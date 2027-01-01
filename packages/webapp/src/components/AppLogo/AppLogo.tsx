import clsx from 'classnames';
import React from 'react';
import styles from './AppLogo.module.scss';
import {
  EMBLEM_HOLES,
  EMBLEM_INK,
  EMBLEM_SAND,
  EMBLEM_VIEW_BOX,
} from './emblem';
import { App } from '@/constants/app';

const draw = (paths: string[]) =>
  paths.map((path) => <path key={path} d={path} />);

/** The emblem. Its lines take the color of the text around it. */
export function AppEmblem({ height }: { height: number }) {
  const id = React.useId();
  const [x, y, width, tall] = EMBLEM_VIEW_BOX.split(' ');

  return (
    <svg
      viewBox={EMBLEM_VIEW_BOX}
      height={height}
      width={(height * Number(width)) / Number(tall)}
      aria-hidden
    >
      <mask
        id={id}
        maskUnits="userSpaceOnUse"
        x={x}
        y={y}
        width={width}
        height={tall}
      >
        <rect x={x} y={y} width={width} height={tall} fill="#fff" />
        <g fill="#000">{draw(EMBLEM_HOLES)}</g>
      </mask>
      <g fill="currentColor" mask={`url(#${id})`}>
        {draw(EMBLEM_INK)}
      </g>
      <g className={styles.sand}>{draw(EMBLEM_SAND)}</g>
    </svg>
  );
}

interface AppLogoProps {
  height?: number;
  className?: string;
}

/** The emblem with the name of the app. */
export function AppLogo({ height = 44, className }: AppLogoProps) {
  return (
    <span className={clsx(styles.logo, className)}>
      <AppEmblem height={height} />
      <span style={{ fontSize: height * 0.5 }}>{App.app_name}</span>
    </span>
  );
}
