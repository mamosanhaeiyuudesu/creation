import React from 'react'
import { registerRoot, Composition, Still } from 'remotion'
import { Video, DURATION, NARRATION_DURATION, FPS } from './Video.jsx'
import { Thumbnail } from './Thumbnail.jsx'

registerRoot(() => (
  <>
  <Still id="KikigakiThumbnail" component={Thumbnail} width={1080} height={1920} />
  <Composition id="KikigakiShort" component={Video} durationInFrames={DURATION} fps={FPS} width={1080} height={1920}
    calculateMetadata={({ props }) => ({ durationInFrames: props.narration ? NARRATION_DURATION : DURATION })} />
  </>
))
