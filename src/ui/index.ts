/**
 * Salt design library. Code outside src/ui imports only from '@/ui'.
 * Built to become its own package later: nothing here imports app code.
 * Tokens: ./tokens.css (imported by src/global.css). Rules: docs/design-system.md.
 */
export { Avatar, initials, type AvatarProps, type AvatarSize } from './primitives/avatar';
export { AccessBadge, ACCESS_WORD, type Access } from './primitives/access-badge';
export { Badge, type BadgeProps, type BadgeTone } from './primitives/badge';
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './primitives/button';
export { Checkbox } from './primitives/checkbox';
export { BarFade } from './primitives/bar-fade';
export { ChapterBar, type ChapterBarProps, type Scrub } from './primitives/chapter-bar';
export { ask, asking, offer } from './ask';
export { HoldMenu, type HoldMenuProps } from './primitives/hold-menu';
export { Divider, type DividerProps } from './primitives/divider';
export { Icon, type IconProps, type IconSize } from './primitives/icon';
export { IconButton, type IconButtonProps, type IconButtonVariant } from './primitives/icon-button';
export { NativeIconButton, type NativeIconButtonProps } from './primitives/native-icon-button';
export { Swap } from './primitives/swap';
export { Segmented, type SegmentedProps } from './primitives/segmented';
export { CameraPlusGlyph } from './primitives/camera-plus-glyph';
export { CalendarGlyph, CalendarPageGlyph } from './primitives/calendar-glyph';
export { FLOAT_GAP, Floating, useFloatShadow } from './primitives/floating';
export { toast, ToastHost } from './primitives/toast';
export { Toggle } from './primitives/toggle';
export { LockedWords } from './primitives/locked-words';
export { Skeleton, SkeletonGrid } from './primitives/skeleton';
export { Unroll, UnrollChevron, useUnroll } from './primitives/unroll';
export { useTiles, useTileWidth } from './primitives/grid';
export { TopBlur } from './primitives/top-blur';
export { TileTitle } from './primitives/tile-title';
export { HeartBurst } from './primitives/heart-burst';
export { ProgressBar } from './primitives/progress-bar';
export { StepPicture, StepRow } from './primitives/step-row';
export { IngredientLine, sentenceCase } from './primitives/ingredient-line';
export { Thumb } from './primitives/thumb';
export { Menu, type MenuItem, type MenuProps } from './primitives/menu';
export { MediaTile, type MediaTileProps } from './primitives/media-tile';
export { Placeholder } from './primitives/placeholder';
export { Video } from './primitives/video';
export { Sheet, type SheetProps } from './primitives/sheet';
export { Text, type TextProps, type TextTone, type TextVariant } from './primitives/text';
export { OnVideo } from './primitives/on-video';
export { Paywall } from './primitives/paywall';
export { PlayBadge } from './primitives/play-badge';
export { opticalPadding, serifInset, serifStyle } from './optical';
export { haptic, type HapticKind } from './haptics';
export { useReducedMotion } from './reduced-motion';
