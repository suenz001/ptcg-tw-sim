// v6.723 投稿區段的現行指紋與歷史轉接。
import { revertV6723IfPresent } from './revert-v6723-deck-post-author.mjs';
import * as Prev from './tourn-revert-v6685.mjs';
export * from './tourn-revert-v6685.mjs';
export const NEW_TAIL_SHA_V6723 = '44562d1784ae8199672061e6092be161ea77fe0521320cb24416d3f9153b9e33';
export const NEW_TEV_SHA_V6723 = '207de0d5ec6ac1b7850848e3da4b9d89390e5f8a43bb203c0e5c22d7c2d1017d';
export const NEW_TEV_LEN_V6723 = 265174;
export const revertV6723 = (block) => revertV6723IfPresent('oracle-admin/server_admin_patch.js', block);
export function revertV6685(b) { return Prev.revertV6685(revertV6723(b)); }
export function revertV188(b) { return Prev.revertV188(revertV6723(b)); }
export function revertV186(b) { return Prev.revertV186(revertV6723(b)); }
export function revertV185(b) { return Prev.revertV185(revertV6723(b)); }
export function revertV184(b) { return Prev.revertV184(revertV6723(b)); }
export function revertV183(b) { return Prev.revertV183(revertV6723(b)); }
export function revertV182(b) { return Prev.revertV182(revertV6723(b)); }
export function revertV181(b) { return Prev.revertV181(revertV6723(b)); }
export function revertV180(b) { return Prev.revertV180(revertV6723(b)); }
export function revertV176(b) { return Prev.revertV176(revertV6723(b)); }
export function revertV173(b) { return Prev.revertV173(revertV6723(b)); }
export function revertToV167(b) { return Prev.revertToV167(revertV6723(b)); }
export function revertToV165(b) { return Prev.revertToV165(revertV6723(b)); }
export function revertToV154(b) { return Prev.revertToV154(revertV6723(b)); }
export function revertToV153(b) { return Prev.revertToV153(revertV6723(b)); }
export function revertToV152(b) { return Prev.revertToV152(revertV6723(b)); }
export function revertToV150(b) { return Prev.revertToV150(revertV6723(b)); }
export function revertToV6384(b) { return Prev.revertToV6384(revertV6723(b)); }
export function revertToV6365(b) { return Prev.revertToV6365(revertV6723(b)); }
export function revertToV6292(b) { return Prev.revertToV6292(revertV6723(b)); }
export function revertToV6291(b) { return Prev.revertToV6291(revertV6723(b)); }
export function revertV6365(b) { return Prev.revertV6365(b); }
