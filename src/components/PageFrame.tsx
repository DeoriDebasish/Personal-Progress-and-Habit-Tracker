import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import type {ChangeEvent, ReactNode} from 'react';
import {areaStyle} from '../areas';
import {formatDay} from '../data/days';
import {useToday} from '../data/useToday';
import {isDemo} from '../isDemo';
import {sendOff} from '../sky/PaperPlanes';
import {Hero} from '../sky/Sky';
import {type PageName, pageLabels} from '../usePage';
import {Giant} from './Giant';

/** Ticking a box anywhere sends a paper plane off from it. */
export const flyOnTick = (area: PageName) => (event: ChangeEvent<HTMLElement>) => {
  const box = event.target as EventTarget as HTMLInputElement;
  if (box.type === 'checkbox' && box.checked && box.role !== 'switch') sendOff(box.parentElement, area);
};

/** The date in small letters, over every headline. */
export function DateLabel() {
  const today = useToday();
  return (
    <p className="mono hero-label">
      <span className="hero-dot" />
      {formatDay(today, 'weekday')} — {formatDay(today, 'date')}
      {isDemo && ' — Demo'}
    </p>
  );
}

export interface Fact {
  value: string;
  label: string;
}

interface PageFrameProps {
  name: PageName;
  /** The light line under the name of the page. */
  line: string;
  actions?: ReactNode;
  /** One or two numbers on the cards in the sky. */
  facts?: Fact[];
  children: ReactNode;
}

/** The sky with the name of the page, and the paper under it. Every page but Today and Progress has this. */
export function PageFrame({name, line, actions, facts = [], children}: PageFrameProps) {
  return (
    <>
      <Hero page={name} className="hero-page">
        <div className="hero-text">
          <DateLabel />
          <Giant isTitle lines={[pageLabels[name], line]} />
          {actions && <div className="hero-actions">{actions}</div>}
        </div>
        {facts.length > 0 && (
          <div className="fact-cards">
            {facts.map(({value, label}) => (
              <div key={label} className="fact-card">
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        )}
      </Hero>
      <PageBody area={name}>{children}</PageBody>
    </>
  );
}

export function PageBody({area, children}: {area: PageName; children: ReactNode}) {
  return (
    <div className="page-body" style={areaStyle(area)} onChange={flyOnTick(area)}>
      {children}
    </div>
  );
}

interface PageSectionProps {
  title: string;
  /** Sits at the end of the title's line. */
  aside?: ReactNode;
  children: ReactNode;
}

/** A titled part of a page, right on the paper. */
export function PageSection({title, aside, children}: PageSectionProps) {
  return (
    <VStack as="section" className="page-section" gap={6}>
      <SectionTitle title={title} aside={aside} />
      {children}
    </VStack>
  );
}

/** The same on a field in the color of its area, for graphs. */
export function Tile({area, title, aside, children}: PageSectionProps & {area: PageName}) {
  return (
    <Card variant="tile" className="tile" style={areaStyle(area)}>
      <VStack as="section" gap={5}>
        <SectionTitle title={title} aside={aside} />
        {children}
      </VStack>
    </Card>
  );
}

function SectionTitle({title, aside}: Omit<PageSectionProps, 'children'>) {
  return (
    <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
      <Heading level={2}>{title}</Heading>
      {typeof aside === 'string' ? <Text className="mono">{aside}</Text> : aside}
    </HStack>
  );
}

interface ChapterProps {
  area: PageName;
  /** Where it is in the list, from 1. */
  place: number;
  /** The first line is heavy and the second one light. */
  title: [string, string];
  children: ReactNode;
}

/** One area on Today: its name stays put on the left while its list goes by. */
export function Chapter({area, place, title: [heavy, light], children}: ChapterProps) {
  return (
    <section className="chapter" style={areaStyle(area)} onChange={flyOnTick(area)}>
      <header className="chapter-title">
        <p className="mono">
          <span className="chapter-dot" />
          0{place} / {pageLabels[area]}
        </p>
        <Heading level={2}>
          {heavy.split(' ').map((word, index) => (
            <span key={index} className={word === 'of' ? 'light' : undefined}>
              {word}{' '}
            </span>
          ))}
          <span className="light">{light}</span>
        </Heading>
      </header>
      <div className="chapter-body">{children}</div>
    </section>
  );
}
