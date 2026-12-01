# Hatch Rest

Control your Hatch Rest night lights and white noise machines from Gladys: light, color, sounds, volume and battery.

## Supported devices

Rest 2nd gen and Rest+ 2nd gen. Other Hatch products (Rest Mini, first-generation Rest+, Restore, Rest Baby) are not supported yet. The battery only exists on the Rest+.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Hatch Rest** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **email** and **password** of your Hatch account (the one of the Hatch Baby app). Save: the integration signs in, finds every supported Rest of the account and shows its status. The **Reconnect and refresh devices** button signs in again (for example after adding a Rest in the Hatch app).

The Rests are reached through the **Hatch cloud**: there is no local control, and both Gladys and the Rest need internet access. A wrong password or a rate limit from Hatch is shown in the integration status, and the integration retries by itself with growing delays.

## Usage

Go to the **Discovery** tab and add your Rests. Each one provides:

- **Light**, **Brightness** and **Color**: the night light;
- **Sound** (play or stop) and **Volume**: the sound machine;
- **Battery** and **Charging** (Rest+ only).

Changes made with the Hatch app or the Rest itself show up in Gladys within a couple of seconds.

## Scenes and dashboards

Scene triggers:

- **Battery low**: a Rest+ fell to 20% or less (variables: device name, battery level);
- **Connection changed**: a Rest went online or offline (variables: device name, new status).

Scene actions:

- **Play a sound**: choose the sound (white noise, ocean, rain, lullabies...) and an optional volume;
- **Set the light**: a color as hex (for example `#FF8800`) and a brightness, 0 turns the light off;
- **Turn off sound and light**.

Dashboard widget **Hatch Rest**: the connection and current sound of every Rest, its volume and battery, and a button to turn it off.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-hatch-rest/issues). This integration relies on the unofficial Hatch protocol documented by the [ha_hatch](https://github.com/dahlb/ha_hatch) project and is not affiliated with Hatch.
