import './game-polish.css';
import type {GameProps} from './game';
import {ColorGame} from './puzzles/color';
import {DetectiveGame} from './puzzles/detective';
import {ShadowGame} from './puzzles/shadow';
export {ColorGame,DetectiveGame,ShadowGame};
export function PuzzleGame(props:GameProps){return props.id==='color'?<ColorGame {...props}/>:props.id==='detective'?<DetectiveGame {...props}/>:<ShadowGame {...props}/>;}
