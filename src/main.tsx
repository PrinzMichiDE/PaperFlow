import React from 'react';
import ReactDOM from 'react-dom/client';
import { FluentProvider } from '@fluentui/react-components';
import App from './App';
import { paperFlowTheme } from './lib/fluent-theme';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FluentProvider theme={paperFlowTheme}>
      <App />
    </FluentProvider>
  </React.StrictMode>,
);
