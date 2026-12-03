// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// SDK wiring only: the Hoval logic lives in src/service.js and src/hoval/.
// Handlers are registered BEFORE connect(). The SDK reads the environment
// variables of the Gladys supervisor by itself (`new GladysIntegration()`).
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices } from './src/devices/index.js';
import { OPERATION_FEATURE } from './src/devices/circuits.js';
import { HovalService } from './src/service.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = new HovalService(gladys);
service.configure(normalizeConfig());

const NOT_CONFIGURED = {
  en: 'Enter your Hoval Connect e-mail and password in the configuration.',
  fr: "Saisissez l'e-mail et le mot de passe Hoval Connect dans la configuration.",
  de: 'Geben Sie E-Mail und Passwort von Hoval Connect in der Konfiguration ein.',
  es: 'Introduzca el correo y la contraseña de Hoval Connect en la configuración.',
};

// Discover the circuits of the account and publish them to Gladys.
async function publishDevices() {
  if (!service.hasCredentials) {
    await service.setStatus(false, NOT_CONFIGURED);
    return;
  }
  await service.discover();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, service.circuits));
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await publishDevices();
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  const circuit = service.findCircuit(device.external_id);
  if (!circuit || !feature.external_id.endsWith(`:${OPERATION_FEATURE}`)) {
    throw new Error(`No command handler for ${feature.external_id}`);
  }
  await service.setOperation(circuit, value === 1);
});

// Gladys polls every minute; the service reads the cloud at the pace of the
// `poll_frequency` config (Hoval asks for 15 minutes at the very least).
gladys.onPoll(async (device) => {
  if (!(await service.refresh())) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

gladys.onAction('test_connection', async () => {
  if (!service.hasCredentials) {
    return NOT_CONFIGURED;
  }
  await service.testConnection();
  return {
    en: 'Connection to Hoval Connect succeeded.',
    fr: 'Connexion à Hoval Connect réussie.',
    de: 'Verbindung zu Hoval Connect erfolgreich.',
    es: 'Conexión con Hoval Connect correcta.',
  };
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(service, { fields }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, () => widget.get(service));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params) =>
      widget.action(service, { actionKey, params }),
    );
  }
}

async function initialize() {
  await publishDevices();
  if (service.hasCredentials) {
    await service.refresh({ force: true });
  }
  refreshWidgets(gladys);
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  service.configure(normalizeConfig(newConfig));
  try {
    await initialize();
  } catch (err) {
    logger.error('Update after configuration change failed', err.message);
    await service.reportFailure(err);
  }
});

gladys.on('connected', async () => {
  try {
    service.configure(normalizeConfig(await gladys.getConfig()));
    await initialize();
  } catch (err) {
    // Never log the credentials: the message of our own errors has none.
    logger.error('Post-connection initialization failed', err.message);
    if (service.hasCredentials) {
      await service.reportFailure(err);
    }
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Hoval Connect integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
