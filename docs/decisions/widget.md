# Home screen widget

**Choice:** `expo-widgets`, with `expo-background-task` for updates.

## How it works

- The app stores the next 24 hours of results in the widget, in steps of 15 minutes, with equal neighbours stored once. The widget picks the step itself each time Android draws it, so it moves on, and turns grey after 24 hours, without the app or the network.
- A background task fetches a new forecast about every 30 minutes. Android decides the exact time, and runs it only with a network connection.
- `expo-widgets` tells Android never to redraw a widget by itself. `plugins/withWidgetRedraw.js` changes that to every 30 minutes, the shortest time Android allows. Without it, an offline phone would keep an old colour.

## Checked

- `test/widget` runs the real layout in the widget's own engine, including the change to grey.
- The Android project contains the widget and the 30-minute redraw.

## Still to check on a phone

- Leave the widget on the home screen for 24 hours with the app closed, including one restart. Pass: it updates at least hourly while the phone is in use.
- Turn on flight mode for an hour. Pass: the widget moves on to the next hour.
- Resize it, and tap it. Pass: the text fits, and the app opens on the widget's place.

If a check fails, the next choices are `react-native-android-widget`, then a Kotlin widget.
