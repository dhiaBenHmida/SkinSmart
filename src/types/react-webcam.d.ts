declare module 'react-webcam' {
  import { Component, ComponentType, CSSProperties } from 'react';
  
  interface WebcamProps {
    audio?: boolean;
    screenshotFormat?: string;
    videoConstraints?: MediaTrackConstraints;
    mirrored?: boolean;
    onUserMedia?: (stream: MediaStream) => void;
    onUserMediaError?: (error: any) => void;
    style?: CSSProperties;
  }

  class Webcam extends Component<WebcamProps> {
    video: HTMLVideoElement | null;
  }

  export default Webcam;
} 