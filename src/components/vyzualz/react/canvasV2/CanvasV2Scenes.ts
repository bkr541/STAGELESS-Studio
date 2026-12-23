/**
 * Canvas V2 scenes. CLEAN is the first: like CLEAN PLAYBACK in the current CANVAS, it shows the source as it is,
 * with no effect and no processing. Scenes are added here as Canvas V2 grows.
 */
export const CANVAS_V2_SCENES = [
  {
    id: 'clean',
    name: 'CLEAN',
    description: 'Plays the first media in the Media Bank exactly as it is: fitted to the frame, with no effects and no processing.',
    tags: ['source', 'unprocessed'],
  },
] as const

export type CanvasV2SceneId = (typeof CANVAS_V2_SCENES)[number]['id']

export const CANVAS_V2_DEFAULT_SCENE_ID: CanvasV2SceneId = 'clean'

export function isCanvasV2SceneId(value: unknown): value is CanvasV2SceneId {
  return CANVAS_V2_SCENES.some(scene => scene.id === value)
}
