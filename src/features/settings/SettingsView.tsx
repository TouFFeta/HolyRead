import React from 'react';
import { CustomizeView, type CustomizeViewProps } from './CustomizeView';

export const SettingsView: React.FC<CustomizeViewProps> = (props) => {
  return <CustomizeView {...props} />;
};
