import React from 'react'
import { registerRoot, Composition } from 'remotion'
import { Video, DURATION, FPS } from './Video.jsx'

registerRoot(() => (
  <>
    <Composition id="DiaryShort" component={Video} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} />
  </>
))
