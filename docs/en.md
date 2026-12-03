# Hoval Connect

Monitor and control Hoval boilers and heat pumps through the Hoval Connect cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Hoval Connect** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **e-mail** and **password** of your Hoval Connect account (the one of the mobile app). Use **Test the connection** to check them. The refresh interval is 15 minutes by default and cannot go lower: Hoval asks for it.

The integration only uses the Hoval cloud (no local connection). It talks to the same service as the mobile app, which is not an official public API: Hoval can change it.

## Usage

Run a scan in the Discovery tab: every circuit of your installations becomes a device.

- **Heating circuit (HK)**: room and flow temperatures (actual and target).
- **Hot water (WW)**: temperature and target.
- **Boiler / heat pump (BL)**: boiler, target and return temperatures.
- **Buffer tank (PS)**: temperature.
- **HomeVent ventilation (HV)**: outside and exhaust temperature, humidity.

Heating, hot water and ventilation circuits also have an **Operation** switch: on = running (time program `week1`), off = standby.

## Scenes and dashboards

**Triggers**

- _Hoval fault reported_: a new fault appears on an installation (variables: installation, description, code, type).
- _Circuit program changed_: a circuit switched program (variables: circuit, new and previous program).

**Actions**

- _Run or stop a circuit_, _Set a temporary temperature_ (°C, for 0.5 to 24 hours or until the end of the phase), _Cancel the temporary temperature_, _Refresh Hoval data_.

**Widget** _Hoval installation_: live temperatures, cloud connection, active faults and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-hoval-connect/issues).
