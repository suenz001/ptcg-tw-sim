// v6.727 公布欄修改錦標賽區段：現行指紋及歷史串接。
import { revertV6727Tail } from './revert-v6727-deck-post-covers.mjs';
import * as Prev from './tourn-revert-v6724.mjs';
export * from './tourn-revert-v6724.mjs';
export const NEW_TAIL_SHA_V6727 = '540cca72269aed7990ff107e94f7f3abebedcc63cbdc149271f768395b2495b3';
export const NEW_TEV_SHA_V6727 = '7ad6acab9dae91c98987cb4fad51e64b4eb9e3b558aaf65618e592f77a47253d';
export const NEW_TEV_LEN_V6727 = 268750;
export const revertV6727 = revertV6727Tail;
export function revertV6724(b) { return Prev.revertV6724(revertV6727(b)); }
export function revertV6723(b) { return Prev.revertV6723(revertV6727(b)); }
export function revertV6685(b) { return Prev.revertV6685(revertV6727(b)); }
export function revertV188(b) { return Prev.revertV188(revertV6727(b)); }
export function revertV186(b) { return Prev.revertV186(revertV6727(b)); }
export function revertV185(b) { return Prev.revertV185(revertV6727(b)); }
export function revertV184(b) { return Prev.revertV184(revertV6727(b)); }
export function revertV183(b) { return Prev.revertV183(revertV6727(b)); }
export function revertV182(b) { return Prev.revertV182(revertV6727(b)); }
export function revertV181(b) { return Prev.revertV181(revertV6727(b)); }
export function revertV180(b) { return Prev.revertV180(revertV6727(b)); }
export function revertV176(b) { return Prev.revertV176(revertV6727(b)); }
export function revertV173(b) { return Prev.revertV173(revertV6727(b)); }
export function revertToV167(b) { return Prev.revertToV167(revertV6727(b)); }
export function revertToV165(b) { return Prev.revertToV165(revertV6727(b)); }
export function revertToV154(b) { return Prev.revertToV154(revertV6727(b)); }
export function revertToV153(b) { return Prev.revertToV153(revertV6727(b)); }
export function revertToV152(b) { return Prev.revertToV152(revertV6727(b)); }
export function revertToV150(b) { return Prev.revertToV150(revertV6727(b)); }
export function revertToV6384(b) { return Prev.revertToV6384(revertV6727(b)); }
export function revertToV6365(b) { return Prev.revertToV6365(revertV6727(b)); }
export function revertToV6292(b) { return Prev.revertToV6292(revertV6727(b)); }
export function revertToV6291(b) { return Prev.revertToV6291(revertV6727(b)); }
export function revertV6365(b) { return Prev.revertV6365(revertV6727(b)); }
