export const GAME_W = 960
export const GAME_H = 540
/** The canvas is drawn at RES x the logical 960 x 540 so sprites, buildings and text stay sharp when the stage is enlarged. */
export const RES = 2
export const WORLD_W = 5000
/** Archive terminals stay west of this x so the PC cafe district at the east end has the street to itself. */
export const TERMINALS_END = 3840
export const CAFE_X = 4000
export const GROUND_H = 48
export const GROUND_TOP = GAME_H - GROUND_H

export const GRAVITY_Y = 1500
export const PLAYER = { speed: 230, jump: 580, jumpCut: 180, coyoteMs: 90, bufferMs: 110 }

export const MAX_TERMINALS = 6
export const INTERACT_RANGE = 64
export const PAGE_SIZE = 6

export const FONT = "'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif"
export const COLOR = {
  cyan: 0x22e8ff, magenta: 0xff2a8a, violet: 0x2b1055, night: 0x050510, panel: 0x0a0f24, amber: 0xffb02e,
}
