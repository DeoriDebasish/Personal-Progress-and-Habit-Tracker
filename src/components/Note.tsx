const arrows = {
  up: {box: '0 0 64 48', lines: ['M60 40C38 46 16 34 10 8', 'M3 17 10 7l9 8']},
  right: {box: '0 0 160 48', lines: ['M4 26C44 46 108 48 152 14', 'M136 17 153 13l-6 15']},
};

/** A few words in handwriting, with a drawn arrow to what they are about. */
export function Note({children, arrow = 'right'}: {children: string; arrow?: keyof typeof arrows}) {
  const {box, lines} = arrows[arrow];
  return (
    <p key={children} className="note" data-arrow={arrow}>
      <svg viewBox={box} aria-hidden>
        {lines.map(line => (
          <path key={line} pathLength="1" d={line} />
        ))}
      </svg>
      <span>{children}</span>
    </p>
  );
}
