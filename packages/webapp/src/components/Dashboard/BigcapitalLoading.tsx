import classNames from 'classnames';
import React from 'react';
import { AppLogo } from '@/components/AppLogo';

import '@/style/components/BigcapitalLoading.scss';

interface BigcapitalLoadingProps {
  className?: string;
}

/**
 * App logo while loading.
 */
export default function BigcapitalLoading({
  className,
}: BigcapitalLoadingProps) {
  return (
    <div className={classNames('bigcapital-loading', className)}>
      <div className="center">
        <AppLogo />
      </div>
    </div>
  );
}
