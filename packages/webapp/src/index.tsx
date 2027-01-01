// @ts-nocheck
import 'regenerator-runtime/runtime';
import 'flexboxgrid/dist/flexboxgrid.min.css';
import './wdyr';
import { OverlaysProvider } from '@blueprintjs/core';
import React from 'react';
import ReactDOM from 'react-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { PersistGate } from 'redux-persist/integration/react';
import '@/services/timezones';
import '@/services/yup';
import App from '@/components/App';
import { store, persistor } from '@/store/create-store';

ReactDOM.render(
  <Provider store={store}>
    <PersistGate loading={null} persistor={persistor}>
      <BrowserRouter>
        <OverlaysProvider>
          <App />
        </OverlaysProvider>
      </BrowserRouter>
    </PersistGate>
  </Provider>,
  document.getElementById('root'),
);
