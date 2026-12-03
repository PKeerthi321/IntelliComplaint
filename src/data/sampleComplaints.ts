export interface ComplaintPreset {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const ASSESSMENT_SAMPLE_COMPLAINT =
  'I ordered a laptop last week. My payment was deducted twice, my order has not arrived, and nobody is responding to my emails.';

export const COMPLAINT_PRESETS: ComplaintPreset[] = [
  {
    id: 'sample',
    label: 'Example Sample',
    description: 'Preloaded assessment complaint with billing, delivery, and support issues',
    text: ASSESSMENT_SAMPLE_COMPLAINT,
  },
  {
    id: 'test-a',
    label: 'Test A',
    description: 'Multi-issue detection: duplicate payment, missing order, unresponsive support',
    text: "My payment was deducted twice, my order hasn't arrived, and support is not responding.",
  },
  {
    id: 'test-b',
    label: 'Test B',
    description: 'Damaged product and prolonged pending replacement request',
    text: 'I received a damaged phone and my replacement request has been pending for two weeks.',
  },
  {
    id: 'test-c',
    label: 'Test C',
    description: 'Negation handling: successful single payment with delayed delivery',
    text: 'My payment was successful and I was charged only once, but my order is delayed.',
  },
];
