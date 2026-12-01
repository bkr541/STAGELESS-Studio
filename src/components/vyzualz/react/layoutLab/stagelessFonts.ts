import sansThin from '../../../../assets/fonts/STAGELESS_Sans-Thin.otf?url'
import sansExtraLight from '../../../../assets/fonts/STAGELESS_Sans-ExtraLight.otf?url'
import sansLight from '../../../../assets/fonts/STAGELESS_Sans-Light.otf?url'
import sansRegular from '../../../../assets/fonts/STAGELESS_Sans-Regular.otf?url'
import sansMedium from '../../../../assets/fonts/STAGELESS_Sans-Medium.otf?url'
import sansSemiBold from '../../../../assets/fonts/STAGELESS_Sans-SemiBold.otf?url'
import sansBold from '../../../../assets/fonts/STAGELESS_Sans-Bold.otf?url'
import modularExtraLight from '../../../../assets/fonts/STAGELESS_Modular-ExtraLight-Updated.ttf?url'
import { BRAND_FONT_FILES } from './brandKitModel'

const URLS: Record<string, string> = {
  'STAGELESS_Sans-Thin.otf': sansThin,
  'STAGELESS_Sans-ExtraLight.otf': sansExtraLight,
  'STAGELESS_Sans-Light.otf': sansLight,
  'STAGELESS_Sans-Regular.otf': sansRegular,
  'STAGELESS_Sans-Medium.otf': sansMedium,
  'STAGELESS_Sans-SemiBold.otf': sansSemiBold,
  'STAGELESS_Sans-Bold.otf': sansBold,
  'STAGELESS_Modular-ExtraLight-Updated.ttf': modularExtraLight,
}

/**
 * The app's bundled STAGELESS Sans and STAGELESS Modular as @font-face rules with the built asset URLs. Layout Lab opens in its
 * own window, which receives the app's font tokens but not typography.css, so the Brand Kit tab declares the faces itself.
 */
export const STAGELESS_FONT_FACES_CSS = BRAND_FONT_FILES.map(face => (
  `@font-face { font-family: '${face.family}'; src: url('${URLS[face.file]}') format('${face.format}'); font-weight: ${face.weight}; font-style: normal; font-display: swap; }`
)).join('\n')
