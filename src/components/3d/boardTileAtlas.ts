import * as THREE from 'three';
import { BOARD_SPACES, boardSpaceSubtitle } from '../../data/boardData';
import { BOARD_EMBLEMS, tileEnamel } from '../../data/boardHeraldry';
import type { BoardSpace } from '../../types/game';

export const TILE_ATLAS_SIZE = 1024;
const CELL_W = 128;
const CELL_H = 192;
const ink = '#262743';

export function tileAtlasRect(id: number): [number, number, number, number] {
  return [(id % 8 * CELL_W + 2) / 1024, 1 - ((Math.floor(id / 8) + 1) * CELL_H - 2) / 1024,
    (CELL_W - 4) / 1024, (CELL_H - 4) / 1024];
}

export function badgeAtlasRect(index: number): [number, number, number, number] {
  return [(index * 64 + 2) / 1024, 2 / 1024, 60 / 1024, 60 / 1024];
}

function plaque(width: number, height: number, inset: number, bevel: number) {
  const l = inset, r = width - inset, t = inset, b = height - inset;
  return new Path2D('M' + (l + bevel) + ' ' + t + 'H' + (r - bevel) + 'L' + r + ' ' + (t + bevel) +
    'V' + (b - bevel) + 'L' + (r - bevel) + ' ' + b + 'H' + (l + bevel) + 'L' + l + ' ' + (b - bevel) +
    'V' + (t + bevel) + 'Z');
}

function letter(c: CanvasRenderingContext2D, text: string, y: number, size: number, color: string, style = 'Georgia, serif') {
  c.font = 'bold ' + size + 'px ' + style;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, 64, y, 109);
}

function title(c: CanvasRenderingContext2D, name: string, y: number, size: number) {
  c.font = 'bold ' + size + 'px Georgia, serif';
  if (c.measureText(name).width <= 108) {
    letter(c, name, y, size, ink);
    return;
  }
  const words = name.split(' ');
  if (words.length === 1) {
    letter(c, name, y, size * 108 / c.measureText(name).width, ink);
    return;
  }
  let cut = 1, spread = Infinity;
  for (let i = 1; i < words.length; i++) {
    const width = Math.max(c.measureText(words.slice(0, i).join(' ')).width, c.measureText(words.slice(i).join(' ')).width);
    if (width < spread) { cut = i; spread = width; }
  }
  const fit = Math.min(size, size * 108 / spread);
  letter(c, words.slice(0, cut).join(' '), y - fit * .53, fit, ink);
  letter(c, words.slice(cut).join(' '), y + fit * .53, fit, ink);
}

function paintTile(c: CanvasRenderingContext2D, space: BoardSpace) {
  const corner = space.id % 10 === 0;
  const height = corner ? 96 : 192;
  const enamel = tileEnamel(space);
  const border = plaque(128, height, 4, 11);
  const stone = c.createLinearGradient(0, 1, 128, height);
  stone.addColorStop(0, '#f8e6cb');
  stone.addColorStop(.28, '#fff7e9');
  stone.addColorStop(.78, '#f9ecda');
  stone.addColorStop(1, '#e9d4bd');
  c.fillStyle = stone;
  c.fill(border);
  c.lineWidth = corner ? 1.8 : 2.4;
  c.strokeStyle = enamel;
  c.stroke(border);
  c.lineWidth = .85;
  c.strokeStyle = '#ba8a51';
  c.stroke(plaque(128, height, 8, 8));

  // Stone veining is intentionally light around the glyphs and lettering.
  c.save();
  c.clip(plaque(128, height, 9, 8));
  c.strokeStyle = '#b5886340';
  c.lineWidth = .70;
  for (let i = 0; i < 4; i++) {
    const y = (i + .5) * height / 4;
    c.beginPath();
    c.moveTo(0, y + 8);
    c.bezierCurveTo(18, y + i * 2, 28, y + 25, 44, y + 19);
    c.moveTo(128, height - y - 7);
    c.bezierCurveTo(112, height - y + 5, 101, height - y - 15, 93, height - y - 9);
    c.stroke();
  }
  c.restore();

  const markY = corner ? 29 : 51;
  c.save();
  c.translate(64, markY);
  c.scale(corner ? .63 : 1.08, corner ? .63 : 1.08);
  c.beginPath();
  c.ellipse(0, 0, 29, 29, 0, 0, Math.PI * 2);
  c.fillStyle = enamel + '1c';
  c.fill();
  c.strokeStyle = '#b4874c';
  c.lineWidth = 1.10;
  c.stroke();
  c.lineWidth = 2.75;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = enamel;
  c.stroke(new Path2D(BOARD_EMBLEMS[space.id]));
  c.restore();

  if (corner) {
    letter(c, space.shortName, 60, 16.2, ink);
    letter(c, space.id === 0 ? 'GO  ·  $200' : boardSpaceSubtitle(space), 78, 10.3, enamel, 'Arial, sans-serif');
    return;
  }

  title(c, space.shortName, 112, 26);
  const lower = space.price !== undefined ? '$' + space.price :
    space.taxAmount !== undefined ? 'Pay $' + space.taxAmount : boardSpaceSubtitle(space);
  c.strokeStyle = '#ac825d8c';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(35, 146);
  c.lineTo(93, 146);
  c.stroke();
  letter(c, lower, 165, space.price !== undefined || space.taxAmount !== undefined ? 22 : 15.7, enamel, 'Arial, sans-serif');
}

/** One deterministic atlas, shared by the engravings and ownership markers. */
export function createBoardTileAtlas(anisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE_ATLAS_SIZE;
  const c = canvas.getContext('2d')!;
  for (const space of BOARD_SPACES) {
    c.save();
    c.translate(space.id % 8 * CELL_W, Math.floor(space.id / 8) * CELL_H);
    if (space.id % 10 === 0) c.scale(1, 2);
    paintTile(c, space);
    c.restore();
  }
  for(let i=0;i<7;i++){
    c.save();c.translate(i*64+32,992);c.fillStyle=i===6?'#4a4458':'#392442';c.strokeStyle='#dbb76c';c.lineWidth=3;
    c.beginPath();c.arc(0,0,25,0,Math.PI*2);c.fill();c.stroke();if(i===6){
      // Mortgage mark: two interlocking chain links.
      c.rotate(-Math.PI/4);c.lineWidth=4.5;c.lineCap='round';
      const link=(cx:number,color:string)=>{c.strokeStyle=color;c.beginPath();
        c.arc(cx-4.5,0,6.5,Math.PI/2,Math.PI*1.5);c.arc(cx+4.5,0,6.5,-Math.PI/2,Math.PI/2);c.closePath();c.stroke();};
      link(-6,'#c9ced8');link(6,'#fff1c9');
      // Redraw part of the first link on top so the two links look interlocked.
      c.save();c.beginPath();c.rect(-5,-10,10,10);c.clip();link(-6,'#c9ced8');c.restore();
    }else{c.fillStyle='#fff1c9';c.font='700 23px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(`P${i+1}`,0,1);}
    c.restore();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.name='V16 royal tile engravings 1024';texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(16,anisotropy);texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true;return texture;
}
