# Temperature at the flying height

**Decision:** the temperature at the flying height comes from the forecast's own values at different heights, and the colder of the ground and the flying height counts for the result.

- Before, the app took 6.5°C off for every 1,000 m. On clear winter nights the air is often warmer above the ground, so that rule was wrong in both size and direction. In a forecast for Calgary it was -9.7°C at the ground and -2.4°C at 80 m.
- Open-Meteo's default mixes weather models. In one check its models gave -5.0°C and -8.4°C for the same place and hour at 2 m, so a ground value from one and a height value from another cannot be compared.
- For this reason a separate request asks one model (`gfs_global`) for 2 m, 80 m, 120 m and the pressure levels up to about 1,500 m and more. Only the **difference** between its own 2 m and higher values is used, and added to the ground temperature the app already shows.
- Differences between two heights, and between two hours for steps of 15 minutes, are worked out in a straight line. Above the last height, and when the extra request fails, the old 6.5°C rule is used.
- The colder value counts for both temperature limits, because a battery starts at the ground and works at the flying height. The highest temperature limit therefore also looks at the colder one.
- It costs one more request for each place and update.
