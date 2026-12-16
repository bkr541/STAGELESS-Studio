import { BRAND_NAME } from '../../brand'

/**
 * The private beta's Terms of Service and Privacy Notice, as data so the dialog, the sign-up record and the tests all read one source.
 * It is written in plain language from what the app and its Supabase project actually do (docs/beta-operations.md lists where each statement
 * comes from). It has not had legal review: have it reviewed, and fill in BETA_CONTACT_EMAIL and the governing law, before any public release.
 */

/** Changes whenever the text below changes. Sent with sign-up and stored on the account (`profiles.terms_version`, migration 0076). */
export const BETA_TERMS_VERSION = '2026-12-16'

/** Where testers write to about their data or these terms. Empty until the owner supplies an address; the dialog then omits the contact line. */
export const BETA_CONTACT_EMAIL = ''

export interface BetaTermsSection { readonly heading: string; readonly paragraphs: readonly string[] }

export const BETA_TERMS_SECTIONS: readonly BetaTermsSection[] = [
  {
    heading: 'Agreeing to these terms',
    paragraphs: [
      `These terms and this privacy notice apply to your use of the ${BRAND_NAME} private beta. By ticking the box when you create your account you agree to them. If you do not agree, do not create an account. You must be old enough to enter a contract where you live.`,
    ],
  },
  {
    heading: 'The beta',
    paragraphs: [
      `${BRAND_NAME} is pre-release software offered by invitation for testing. Features may change, break or be removed, and saved work may need to be recreated. It is provided as it is, without promises about availability or fitness for a particular purpose. Keep your own copies of anything you upload or create.`,
      'Please do not share builds, invites, screenshots of unreleased scenes or other beta material with people who have not been invited.',
    ],
  },
  {
    heading: 'Your account',
    paragraphs: [
      'Keep your password private and tell us if you think someone else has used your account. You are responsible for what happens under your account. Beta access is personal to the person who was invited.',
    ],
  },
  {
    heading: 'Your content',
    paragraphs: [
      `Music, images, videos, logos, fonts, models and anything else you upload or create stay yours. You give ${BRAND_NAME} permission to store, process and display that content only as needed to run the app for you, including playing it, rendering it and showing it on screens you cast to.`,
      'Only upload material you have the right to use. You are responsible for any licences, clearances or permissions that your own music, visuals and performances need, including public performance, streaming and recording rights.',
    ],
  },
  {
    heading: 'Acceptable use',
    paragraphs: [
      `Do not use ${BRAND_NAME} to break the law or anyone's rights, to upload harmful or malicious files, to try to get around access controls, daily limits or the invitation system, to probe or disrupt the service, or to copy or reverse engineer the app beyond what the law allows.`,
    ],
  },
  {
    heading: 'What we keep about you',
    paragraphs: [
      'Your email address, display name, artist name, profile picture, the time you signed in, and the version of these terms you agreed to and when. Your projects, scenes, pads, settings and brand kit, so they are there on every device. Your uploads (see below). Any issue reports you send.',
      'Administrators of the beta can see account details and issue reports in order to run and support the beta.',
    ],
  },
  {
    heading: 'Your profile picture is public',
    paragraphs: [
      'Profile pictures are stored in a public location. Anyone who has the link to your picture can open it without signing in. Only use a picture you are happy to have public, and remove or replace it at any time.',
    ],
  },
  {
    heading: 'Your uploads are private',
    paragraphs: [
      'Audio, media, models, fonts and analysis files are stored in private storage tied to your account. They are not available to other testers or the public, and are used only to play and render your work.',
    ],
  },
  {
    heading: 'Camera and microphone',
    paragraphs: [
      'The camera and microphone are used only when you turn on a feature that needs them (for example HEADLINER camera effects or live audio input). Video and audio from them are processed on your computer and are not uploaded.',
    ],
  },
  {
    heading: 'Lyric transcription',
    paragraphs: [
      'If you ask the app to transcribe lyrics, the audio of that track is sent to a third-party speech-recognition provider (Groq, by default) to produce the text. Nothing else about you is sent. Each account has a limit on how many transcriptions it can run in 24 hours. The provider handles that audio under its own terms.',
    ],
  },
  {
    heading: 'Diagnostics and issue reports',
    paragraphs: [
      'The app keeps a local log to help diagnose problems. When you send a report, it can include that log after links, file paths, email addresses and sign-in tokens are removed, plus your app version, operating system, graphics card and what the app was doing. You choose whether to include diagnostics with each report.',
    ],
  },
  {
    heading: 'Casting',
    paragraphs: [
      'Casting to another screen sends the picture directly between your devices where possible. The cast service only helps your devices find each other. On some networks a relay server may carry the connection instead; the picture is still sent between your devices and is not stored.',
    ],
  },
  {
    heading: 'Who handles your data',
    paragraphs: [
      `${BRAND_NAME} runs on Supabase, which hosts accounts, the database and file storage. The speech-recognition provider above receives audio only when you ask for a transcription. We do not sell your personal data and do not use it for advertising.`,
    ],
  },
  {
    heading: 'Keeping and deleting your data',
    paragraphs: [
      `We keep your data while your account is open. You can delete your uploads in the Media Manager, and you can stop using ${BRAND_NAME} at any time. If you ask us to delete your account, your uploads, profile and reports are removed from the service.`,
    ],
  },
  {
    heading: 'Ending access',
    paragraphs: [
      'We may suspend or end beta access, including by withdrawing an invitation, if these terms are broken, if the beta ends, or if we need to protect the service or other people.',
    ],
  },
  {
    heading: 'Responsibility',
    paragraphs: [
      `To the extent the law allows, ${BRAND_NAME} is not responsible for lost work, lost data, interrupted shows or performances, or other indirect losses that result from using pre-release software. Nothing in these terms limits any right you have by law that cannot be limited.`,
    ],
  },
  {
    heading: 'Changes to these terms',
    paragraphs: [
      'When these terms change, the version shown above changes with them, and you may be asked to agree again. Using the app after you have agreed to a new version means you accept it.',
    ],
  },
]
