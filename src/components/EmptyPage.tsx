import {EmptyState} from '@astryxdesign/core/EmptyState';
import type {Terrain} from '@lucasmarkes/hairline/react';
import type {CSSProperties, ReactNode} from 'react';

/** Hairline draws with these. The plate has to match the paper behind the figure. */
const pen = {
  '--hairline-stroke': '1.3',
  '--hairline-plate': 'var(--paper)',
  '--hairline-hi': 'var(--color-text-primary)',
  '--hairline-edge': 'var(--color-text-primary)',
  '--hairline-mid': 'var(--color-text-secondary)',
  '--hairline-lo': 'var(--area)',
  inlineSize: 'min(22rem, 70vw)',
} as CSSProperties;

interface EmptyPageProps {
  /** A Hairline figure. It is decoration, so screen readers skip it. */
  figure: typeof Terrain;
  title: string;
  description: string;
  actions: ReactNode;
}

export function EmptyPage({figure: Figure, title, description, actions}: EmptyPageProps) {
  return <EmptyState headingLevel={2} icon={<Figure style={pen} />} title={title} description={description} actions={actions} />;
}
