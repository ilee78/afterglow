export type Heading = {
  /** Which way the top of the phone points, clockwise from north. */
  degrees: number;
  needsCalibration: boolean;
};

export type HeadingState = {
  /** Null when there is no reading: no compass, or not allowed yet. */
  heading: Heading | null;
  /** Label for a button that would get a reading, or a better one. Null when there is nothing to ask for. */
  prompt: string | null;
  enable: () => void;
};
