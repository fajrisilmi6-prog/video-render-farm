import React from 'react';
import {Composition} from 'remotion';
import {ExplainerVideo, calculateMetadata} from './ExplainerVideo';
import {FlatVectorVideo, calculateFlatMetadata} from './FlatVectorVideo';
import type {FlatExplainerProps} from './FlatVectorVideo';
import type {ExplainerProps} from './types';
import {NewsPulseVideo, calculateNewsMetadata} from './news/NewsPulse';
import type {NewsJobProps} from './news/NewsPulse';
import {NotebookVideo, calculateNotebookMetadata} from './NotebookVideo';
import type {NotebookProps} from './types';

const defaultProps: ExplainerProps = {
  title: 'Video Explainer',
  voice: 'id-ID-ArdiNeural',
  fps: 30,
  width: 1080,
  height: 1920,
  audioDuration: 1,
  scenes: [],
  wordTimestamps: [],
};

const defaultNewsProps: NewsJobProps = {
  title: 'News Pulse',
  dateLabel: '',
  ticker: 'JURNAL HARIAN FAJRI',
  sources: [],
  scenes: [],
  wordTimestamps: [],
  audioDuration: 1,
  fps: 30,
  width: 1080,
  height: 1920,
};

const defaultFlatProps: FlatExplainerProps = {
  title: 'Flat Vector Explainer',
  voice: 'id-ID-ArdiNeural',
  fps: 30,
  width: 1080,
  height: 1920,
  audioDuration: 1,
  chapters: [],
  scenes: [],
  wordTimestamps: [],
};

const defaultNotebookProps: NotebookProps = {
  title: 'Notebook Explainer',
  handle: '@mhfajri_silmi',
  fps: 30,
  width: 1080,
  height: 1920,
  audioDuration: 1,
  scenes: [],
  wordTimestamps: [],
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="ExplainerVideo"
      component={ExplainerVideo}
      durationInFrames={30}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultProps}
      calculateMetadata={calculateMetadata}
    />
    <Composition
      id="NewsPulseVideo"
      component={NewsPulseVideo}
      durationInFrames={30}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultNewsProps}
      calculateMetadata={calculateNewsMetadata}
    />
    <Composition
      id="FlatVectorVideo"
      component={FlatVectorVideo}
      durationInFrames={30}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultFlatProps}
      calculateMetadata={calculateFlatMetadata}
    />
    <Composition
      id="NotebookVideo"
      component={NotebookVideo}
      durationInFrames={30}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultNotebookProps}
      calculateMetadata={calculateNotebookMetadata}
    />
  </>
);
