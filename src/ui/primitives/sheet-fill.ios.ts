import { frame } from '@expo/ui/swift-ui/modifiers';

/** iOS: a tall sheet's content fills the sheet (not its own height), so its list can scroll. */
export const sheetFill = [frame({ maxHeight: Infinity, alignment: 'top' })];
