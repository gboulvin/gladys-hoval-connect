// -----------------------------------------------------------------------------
// Dashboard widget: the state of the Hoval installation. Declarative content
// (`value`, `status`, `button`...) rendered by the core. Live tiles follow the
// published states by themselves; the status rows are computed here.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { liveFeatureIds } from './devices/circuits.js';

const logger = createLogger({ name: 'widgets' });

export const HOVAL_STATUS_WIDGET = 'hoval_status';
const ACTIONS = { REFRESH: 'refresh' };
// The widget budget is small: a few tiles are enough for a glance.
const MAX_TILES = 6;

function tiles(gladys, circuits) {
  return circuits.slice(0, MAX_TILES).map((circuit) => ({
    type: 'value',
    label: `${circuit.plantName} - ${circuit.name}`,
    icon: circuit.type === 'WW' ? 'droplet' : 'thermometer',
    device_feature: liveFeatureIds(gladys, circuit)[0].externalId,
  }));
}

function statusItems(service) {
  const items = [
    {
      label: { en: 'Hoval cloud', fr: 'Cloud Hoval', de: 'Hoval-Cloud', es: 'Nube Hoval' },
      icon: 'cloud',
      value: service.connected
        ? { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' }
        : { en: 'Not connected', fr: 'Non connecté', de: 'Nicht verbunden', es: 'No conectado' },
      color: service.connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
    },
  ];
  for (const plant of service.plants) {
    const event = service.lastEventByPlant.get(plant.plantId);
    const active = event && !event.timeResolved;
    items.push({
      label: plant.plantName,
      icon: 'flame',
      value: active
        ? String(event.description || event.code || 'Error').slice(0, 60)
        : { en: 'No active fault', fr: 'Aucun défaut', de: 'Keine Störung', es: 'Sin fallos' },
      color: active ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
    });
  }
  return items;
}

export const WIDGETS = {
  [HOVAL_STATUS_WIDGET]: {
    async get(service) {
      logger.debug(`onWidgetGet <- ${HOVAL_STATUS_WIDGET}`);
      return {
        ttl_seconds: 300,
        components: [
          ...tiles(service.gladys, service.circuits),
          { type: 'status', items: statusItems(service) },
          {
            type: 'button',
            label: {
              en: 'Refresh now',
              fr: 'Actualiser',
              de: 'Jetzt aktualisieren',
              es: 'Actualizar ahora',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH, params: {} },
          },
        ],
      };
    },

    async action(service, { actionKey }) {
      if (actionKey === ACTIONS.REFRESH) {
        await service.refresh({ force: true });
        return {
          en: 'Data refreshed.',
          fr: 'Données actualisées.',
          de: 'Daten aktualisiert.',
          es: 'Datos actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
