# Drone list

The app reads `src/data/drones.json`, which has 114 drones. Raise `version` in the file with every change, so phones pick up the new copy.

## First list

These numbers were read from the maker's own pages on 28 December 2026.

| Make | Model | Wind limit, m/s | Temperature, °C | Normal speed, m/s | Top speed, m/s | Flight time, min |
| --- | --- | --- | --- | --- | --- | --- |
| DJI | [Mavic 4 Pro](https://www.dji.com/uk/mavic-4-pro/specs) | 12 | -10 to 40 | 15.0* | 25 | 51 |
| DJI | [Mini 5 Pro](https://www.dji.com/gr/mini-5-pro/specs) | 12 | -10 to 40 | 10.8* | 18 | 36 |
| DJI | [Air 3S](https://www.dji.com/air-3s/specs) | 12 | -10 to 40 | 12.6* | 21 | 45 |
| DJI | [Flip](https://www.dji.com/flip/specs) | 10.7 | -10 to 40 | 7.2* | 12 | 31 |
| DJI | [Neo](https://www.dji.com/neo/specs) | 8 | -10 to 40 | 6 | 8 | 18 |
| DJI | [Mini 4 Pro](https://www.dji.com/mini-4-pro/specs) | 10.7 | -10 to 40 | 12 | 16 | 34 |
| DJI | [Mini 3](https://www.dji.com/mini-3/specs) | 10.7 | -10 to 40 | 9.6* | 16 | 38 |
| DJI | [Mini 2 SE](https://www.dji.com/mini-2-se/specs) | 10.7 | 0 to 40 | 9.6* | 16 | 31 |
| DJI | [Air 3](https://www.dji.com/air-3/specs) | 12 | -10 to 40 | 12.6* | 21 | 46 |
| DJI | [Mavic 3 Pro](https://www.dji.com/mavic-3-pro/specs) | 12 | -10 to 40 | 12.6* | 21 | 43 |
| DJI | [Mavic 3 Classic](https://www.dji.com/mavic-3-classic/specs) | 12 | -10 to 40 | 12.6* | 21 | 46 |
| DJI | [Avata 2](https://www.dji.com/avata-2/specs) | 10.7 | -10 to 40 | 8 | 16 | 23 |
| DJI | [Avata](https://www.dji.com/support/product/avata) | 10.7 | -10 to 40 | 8 | 14 | 18 |
| DJI | [Mavic 3 Enterprise](https://enterprise.dji.com/mavic-3-enterprise/specs) | 12 | -10 to 40 | 15 | 21 | 45 |
| DJI | [Matrice 4 Series](https://enterprise.dji.com/matrice-4-series/specs) | 12 | -10 to 40 | 12.6* | 21 | 49 |
| Autel | [EVO II Pro V3](https://shop.autelrobotics.com/pages/evo-ii-pro-v3-specifications-aircraft) | 10.7 | -10 to 40 | 10 | 20 | 39 |
| Autel | [EVO Max 4T](https://shop.autelrobotics.com/pages/evo-max-4t-aircraft) | 10.7 | -20 to 50 | 15 | 23 | 42 |
| Autel | [EVO Nano Series](https://www.autelrobotics.com/productdetail/evo-nano-series-drones/) | 7.9 | 0 to 40 | 10 | 15 | 28 |
| Potensic | [Atom 2](https://www.potensic.com/atom-2-specs.html) | 10.5 | 0 to 40 | 9.6* | 16 | 32 |
| Potensic | [Atom](https://www.potensic.com/atom-specs.html) | 10.5 | 0 to 40 | 9.6* | 16 | 32 |
| Parrot | [ANAFI Ai](https://www.parrot.com/en/drones/anafi-ai/technical-documentation/technical-specifications) | 12 | -10 to 40 | 9.6* | 16 | 32 |
| Parrot | [ANAFI USA](https://www.parrot.com/en/drones/anafi-usa/technical-specifications) | 14.7 | -36 to 50 | 8.8* | 14.7 | 32 |
| Parrot | [ANAFI](https://www.parrot.com/en/drones/anafi/technical-specifications) | 13.8 | -10 to 40 | 9.0* | 15 | 25 |
| Skydio | [X10](https://www.skydio.com/x10/technical-specs) | 12.8 | -20 to 45 | 16 | 20 | 40 |

\* Estimated as 60% of the top speed, because the maker only publishes one speed. Makers that publish both give between 50% and 75% for most drones, so this is a careful guess. The app does not use the speeds and flight times for now.

## Added on 29 December 2026

Collected in a shared sheet, partly by hand. "Confirmed" is No when a number was converted from a wind level, came from a shop, a summary or a hand entry, or has no source. The app then asks people to check the drone's manual. Speeds and flight times were left out, because the app does not use them.

| Make | Model | Wind limit, m/s | Temperature, °C | Confirmed | Notes |
| --- | --- | --- | --- | --- | --- |
| DJI | [Mini 3 Pro](https://www.dji.com/support/product/mini-3-pro) | 10.7 | -10 to 40 | Yes |  |
| DJI | [Air 2S](https://www.dji.com/support/product/air-2s) | 10.7 | 0 to 40 | Yes |  |
| DJI | [Mavic 3](https://www.dji.com/support/product/mavic-3) | 12 | -10 to 40 | Yes |  |
| DJI | [Neo 2](https://dl.djicdn.com/downloads/DJI_Neo_2/UM/20260427/DJI_Neo_2_User_Manual_v1.2_zh_cn.pdf) | 10.7 | -10 to 40 | No | [DJI's spec page](https://www.dji.com/neo-2/specs) could not be read automatically, and the manual gives no wind limit. A shop says 10.7 m/s: [link](https://www.bhphotovideo.com/c/product/1940932-REG/dji_cp_fp_00000270_01_dji_neo_2_drone.html) |
| DJI | [Mavic Mini](https://www.dji.com/support/product/mavic-mini) | 8 | 0 to 40 | Yes |  |
| DJI | [Mavic Air 2](https://www.dji.com/support/product/mavic-air-2) | 10.5 | -10 to 40 | Yes | Support page gives 8.5-10.5 m/s; the top is entered. The manual says 10 m/s. Temperatures are from the manual: [link](https://www.lensrentals.com/product-assets/d228e996-cd0e-45b2-9120-e5698bb0a638/Mavic_Air_2_User_Manual_v1.6_enI.pdf) |
| DJI | [Mini 2](https://www.dji.com/support/product/mini-2) | 10.5 | 0 to 40 | Yes | DJI gives a range of 8.5-10.5 m/s; the top is entered |
| DJI | [Mini SE](https://www.dji.com/support/product/mini-se) | 10.5 | 0 to 40 | Yes | DJI gives a range of 8.5-10.5 m/s; the top is entered |
| DJI | [Mini 4K](https://dl.djicdn.com/downloads/DJI_Mini_4K/20260427/DJI_Mini_4K_User_Manual_v1.0_zh-cn.pdf) | 10.7 | 0 to 40 | Yes | From DJI's manual (Chinese edition, v1.0) |
| DJI | [Avata 360](https://www.trovaprezzi.it/manuali/dji_avata_360_con_dji_rc2.pdf) | 10.7 | -10 to 40 | No | [DJI's spec page](https://www.dji.com/avata-360/specs) could not be read automatically. Temperatures are from a copy of DJI's manual. A dealer says 10.7 m/s: [link](https://drdrone.ca/pages/dji-avata-360-technical-specifications) |
| DJI | [Lito 1](https://www.dji.com/uk/lito-1/specs) | 10.7 | 0 to 40 | Yes |  |
| DJI | [Lito X1](https://www.digitalstore.at/media/1a/ce/6d/1776849449/DJI%20Lito%20X1-%20User%20Manual%20v1.0.pdf) | 10.7 | -10 to 40 | No | [DJI's spec page](https://www.dji.com/lito-x1/specs) could not be read automatically. Temperatures are from a copy of DJI's manual. A dealer says 10.7 m/s: [link](https://www.heliguy.com/blogs/posts/dji-lito-x1-vs-dji-lito-1/) |
| DJI | [Mavic 2 Pro](https://www.dji.com/support/product/mavic-2) | 10.6 | -10 to 40 | Yes | DJI gives a range of 29-38 km/h; the top is entered |
| DJI | [Mavic 2 Zoom](https://www.dji.com/support/product/mavic-2) | 10.6 | -10 to 40 | Yes | DJI gives a range of 29-38 km/h; the top is entered |
| DJI | [FPV](https://www.dji.com/support/product/dji-fpv) | 12 | -10 to 40 | No | Wind converted from Level 6; DJI gives no number |
| Autel | [EVO Lite](https://www.adorama.com/col/productManuals/AR102000620.pdf) | 12 | 0 to 40 | No | Wind and temperature came from an automatic summary of Autel's manual. A shop's spec sheet says -10 to 40 °C; the narrower range is entered. Wind converted from Level 7 |
| Autel | [EVO Lite+](https://www.adorama.com/col/productManuals/AR102000620.pdf) | 12 | 0 to 40 | No | Wind and temperature came from an automatic summary of Autel's manual. A shop's spec sheet says -10 to 40 °C; the narrower range is entered. Wind converted from Level 7 |
| Potensic | [Atom SE](https://potensic.com/atom-se-specs) | 10.6 | 0 to 40 | Yes |  |
| Potensic | [Atom 3](https://www.potensic.com/atom-3-specs.html) | 10.7 | 0 to 40 | Yes |  |
| HOVERAir | [X1](https://hoverair.com/blogs/guide/fly-your-hoverair-x1-safely) | 5.4 | 0 to 40 | Yes | HOVERAir's safety guide says not to fly above 5.4 m/s; its spec table says up to 7.9 m/s: [link](https://us.hoverair.com/products/hoverair-x1-pro-promax). The lower is entered |
| HOVERAir | [X1 Pro](https://us.hoverair.com/products/hoverair-x1-pro-promax) | 10.7 | -10 to 40 | Yes | Temperatures are from HOVERAir's safety instructions: [link](https://static.hoverair.com/support/Disclaimer_and_Safety_Instructions_20250916.pdf). Its product page may say up to 45 °C |
| HOVERAir | [X1 PROMAX](https://us.hoverair.com/products/hoverair-x1-pro-promax) | 10.7 | -10 to 40 | Yes | Temperatures are from HOVERAir's safety instructions: [link](https://static.hoverair.com/support/Disclaimer_and_Safety_Instructions_20250916.pdf). Its product page may say up to 45 °C |
| Antigravity | [A1](https://www.antigravity.tech/drone/antigravity-a1/specs) | 10.7 | -10 to 40 | Yes |  |
| Holy Stone | [HS175D](https://app-h5.holystone.com/Article/detail/id/3647.html) | 7.9 | 0 to 40 | No | Wind converted from Level 4 in Holy Stone's FAQ. Its spec table says 2 m/s |
| Holy Stone | [HS360S](https://www.holystone.com/en/Drones/Beginner/HS360S.html) | 5.5 | -10 to 40 | No | Published as 14 to 104 °F. Wind entered by hand |
| Holy Stone | [HS900](https://manuals.plus/m/f0af3c1a2b862ae17ccb58fb51c6ddadbf1a8b3673e726ed2b815db3ab96a983) | 10.7 | -10 to 45 | No | From a copy of the manual. Wind converted from Level 5 |
| Ruko | [F11 Pro 2](https://m.media-amazon.com/images/I/D1zmXFVEqtL.pdf) | 10 | 0 to 40 | No | Temperatures came from an automatic summary of the manual. Wind entered by hand. Ruko writes the name F11PRO 2 |
| DJI | [Mavic Air](https://www.dji.com/support/product/mavic-air) | 10.6 | 0 to 40 | Yes | DJI gives a range of 29-38 km/h; the top is entered |
| DJI | [Mavic Pro](https://www.dji.com/support/product/mavic) | 10 | 0 to 40 | Yes | Wind is the manual's do-not-fly limit, not a rated spec: [link](https://www.manualsdir.com/manuals/810298/dji-mavic-pro.html?page=17) |
| DJI | [Mavic Pro Platinum](https://www.dji.com/support/product/mavic-pro-platinum) | 10 | 0 to 40 | Yes | Wind is the quick start guide's do-not-fly limit, not a rated spec: [link](https://manualmachine.com/dji/mavicproplatinum/7180399-quick-start-guide) |
| DJI | [Spark](https://www.dji.com/support/product/spark) | 10 | 0 to 40 | Yes | Wind is the manual's do-not-fly limit, not a rated spec: [link](https://www.manualslib.com/manual/1266752/Dji-Spark.html?page=46) |
| DJI | [Phantom 4](https://www.dji.com/support/product/phantom-4) | 10 | 0 to 40 | Yes |  |
| DJI | [Phantom 4 Advanced](https://www.dji.com/support/product/phantom-4-adv) | 10 | 0 to 40 | Yes |  |
| DJI | [Phantom 4 Pro](https://www.dji.com/support/product/phantom-4-pro) | 10 | 0 to 40 | Yes |  |
| DJI | [Phantom 4 Pro V2.0](https://www.dji.com/support/product/phantom-4-pro-v2) | 10 | 0 to 40 | Yes |  |
| DJI | [Matrice 30](https://enterprise.dji.com/matrice-30/specs) | 12 | -20 to 50 | Yes | DJI gives one set of numbers for the Matrice 30 Series |
| DJI | [Matrice 30T](https://enterprise.dji.com/matrice-30/specs) | 12 | -20 to 50 | Yes | DJI gives one set of numbers for the Matrice 30 Series |
| DJI | [Mavic 2 Enterprise Advanced](https://www.dji.com/support/product/mavic-2-enterprise-advanced) | 10 | -10 to 40 | Yes |  |
| DJI | [Mavic 3 Multispectral](https://enterprise.dji.com/mavic-3-m/specs) | 12 | -10 to 40 | Yes | DJI also calls it the Mavic 3M. Wind limit is for takeoff and landing |
| DJI | [Mavic 3 Thermal](https://enterprise.dji.com/mavic-3-enterprise/specs) | 12 | -10 to 40 | Yes | DJI also calls it the Mavic 3T. Same page and numbers as the Mavic 3 Enterprise. Wind limit is for takeoff and landing |
| Autel | [EVO II](https://www.adorama.com/col/productManuals/AR102000543.pdf) | 12 | -10 to 40 | No | Wind and temperature came from an automatic summary of the manual. Wind converted from Level 8 |
| Autel | [EVO II Pro (before V3)](https://www.adorama.com/col/productManuals/AR102000543.pdf) | 12 | -10 to 40 | No | Wind and temperature came from an automatic summary of the manual, which covers the EVO II and the first EVO II Pro. Wind converted from Level 8 |
| Autel | [EVO II Dual 640T V3](https://cdn.shopify.com/s/files/1/0047/0247/0190/files/EVO_II_Dual_640T_V3_User_Manual-EN.pdf) | 12 | -10 to 40 | No | Level 6 is for flying and came from an automatic summary of the manual. Autel's brochure says level 8, which the manual gives for hovering. Temperatures match the brochure. Wind converted from Level 6 |
| Autel | [EVO Max 4N](https://www.adorama.com/col/productManuals/A102002198.pdf) | 12 | -20 to 50 | No | Temperatures came from an automatic summary of the 4T/4N manual and may be the battery's. Autel's one-sheet gives 27 mph, which matches 12 m/s |
| HOVERAir | [Versa](https://support.hoverair.com/hc/en-us/articles/44558370815257-Discover-the-Perfect-Fit-X1-X1-PRO-or-X1-PROMAX-We-ve-Got-You-Covered) | 10.7 | -5 to 40 | No | Temperatures entered by hand |
| HOVERAir | [Aqua](https://global.hoverair.com/products/hoverair-aqua) | 17 | -5 to 40 | No | Temperatures came from an automatic summary of [link](https://hoverair.com/pages/aqua). HOVERAir also lists the wind limit as 18.3 m/s; the lower number is entered |
| Holy Stone | [HS360G](https://www.holystone.com/en/Drones/Premium/HS360G.html) | 5.5 | 0 to 40 | Yes | Converted from 18.04 ft/s wind and 22.97 ft/s top speed |
| Holy Stone | [HS600](https://holystone.com/en/Drones/Premium/HS600.html) | 7.9 | 0 to 40 | Yes |  |
| Holy Stone | [HS900 Pro](https://www.holystone.com/en/Drones/Premium/HS900PRO.html) | 10.7 | -10 to 45 | No | Wind converted from Level 5 |
| Ruko | [F11GIM2](https://www.ruko.net/products/ruko-f11gim2) | 12 | 0 to 40 | No | Temperature range is not on the product page. Wind converted from Level 6 |
| Ruko | [F11 Pro](https://ruko.net/products/ruko-f11pro) | 12 | 0 to 40 | No | Ruko writes the name F11PRO. Its page says both level 6 and level 7; the lower was used. No temperature range on the page. Wind converted from Level 6 |
| Ruko | [U11MINI 4K](https://m.media-amazon.com/images/I/C1pLUMkr43L.pdf) | 10.7 | 0 to 40 | No | Wind and temperature came from an automatic summary of the manual (German edition, RC3 version). Wind converted from Level 5 |
| Bwine | F7GB2 Pro | 12 | 0 to 40 | No | No maker's page or manual found for the Pro. The F7GB2 manual has its specs only as pictures. Wind converted from Level 6 |
| Bwine | F7MINI 4K | 10.7 | 0 to 40 | No | No maker's page or manual found. Wind converted from Level 5 |
| FIMI | [X8 SE 2022](https://www.fimi.com/download/x8se2022/FIMI-X8SE-2022-User-Manual-FR.pdf) | 12 | 0 to 40 | No | Wind converted from Level 8, which is from FIMI's comparison table, for the V2: [link](https://store.fimi.com/blogs/x8se-camera-drone-review/how-to-select-the-fimi-products) |
| FIMI | [X8 Mini](https://www.fimi.com/download/x8mini/FIMI-X8-Mini-V2-User-Manual-EN.pdf) | 10.7 | 0 to 40 | No | Temperatures and speed are from the V2 manual. Wind converted from Level 5, which is from FIMI's comparison table: [link](https://store.fimi.com/blogs/x8se-camera-drone-review/how-to-select-the-fimi-products) |
| FIMI | X8 Mini V3 | 10.7 | 0 to 40 | No | Wind converted from Level 5. FIMI's own pages don't use this name; it may be the FIMI MINI 3, which has the same limits: [link](https://www.fimi.com/faq-fimi-mini-3.html) |
| FIMI | [X8 Tele Max](https://www.fimi.com/download/x8tele-max/FIMI-X8-Tele-Max-User-Manual-V1.1.3-20260707.pdf) | 7.9 | 0 to 40 | No | Wind and temperature came from an automatic summary of the manual |
| Hubsan | [Zino Mini Pro](https://www.cmldistribution.co.uk/product/H817D-1/files/H817D%20Hubsan%20Zino%20Mini%20Pro%20Manual%20-%20English.pdf) | 10.7 | 0 to 40 | No | Wind converted from Level 5. Two shops give 8.5-10.5 m/s: [link](https://www.unmannedtechshop.co.uk/products/hubsan-zino-mini-pro-4k-drone-sub-250g) |
| Hubsan | [Zino Pro](https://www.hubsan.com/support/files/products/ZINOPRO/um/manual-en.pdf) | 10.7 | 0 to 40 | No | Hubsan's manual says not to fly in wind and gives no number. Wind converted from Level 5 |
| Hubsan | Blackhawk 2 | 12 | 0 to 40 | No | No maker's page or manual found. Shops write the name Black Hawk 2; some list it as Ace 2 |
| SJRC | F11 4K Pro | 10 | 0 to 40 | No | No maker's page or manual found |
| SJRC | [F22S 4K Pro](https://www.manualslib.com/manual/3042736/Sjrc-F22s.html?page=30) | 7.9 | 0 to 40 | No | The specs page of the manual gives no wind limit. Wind converted from Level 4 |
| Skydio | [2](https://support.skydio.com/hc/article_attachments/360052168754/Skydio_2_Safety_and_Operating_Guide.pdf) | 11.2 | -5 to 40 | Yes | The limit covers gusts too |
| Skydio | [2+](https://www.unmannedsystemstechnology.com/wp-content/uploads/2023/12/Skydio-2-Plus-Enterprise-11-28-23.pdf) | 11.2 | -5 to 40 | Yes | From Skydio's 2+ Enterprise datasheet |
| SkyRover | X1 | 10.7 | -15 to 40 | No | Wind converted from Level 5. A shop says 10 m/s and -5 to 40 °C: [link](https://www.bhphotovideo.com/c/product/1941043-REG/skyrover_cp_ma_00000950_01_x1_drone_yellow.html) |
| SkyRover | S1 | 10 | -15 to 40 | No | Shop numbers only, not from the maker: 10 m/s, -15 to 40 °C: [link](https://www.wellbots.com/products/skyrover-s1-white) |
| Anzu Robotics | [Raptor](https://www.adorama.com/col/productManuals/ANRAPTORT01.pdf) | 12 | -10 to 40 | Yes | One manual covers the Raptor and Raptor T |
| Anzu Robotics | [Raptor T](https://www.adorama.com/col/productManuals/ANRAPTORT01.pdf) | 12 | -10 to 40 | Yes | One manual covers the Raptor and Raptor T |
| DJI | [Phantom 3 Standard](https://www.dji.com/support/product/phantom-3-standard) | 10 | 0 to 40 | Yes | Wind is DJI's do-not-fly limit, not a rated spec: [link](https://www.fullcompass.com/common/files/25770-DJIPhantom3StandardSafetyGuidelines.pdf) |
| DJI | [Phantom 3 Advanced](https://www.fullcompass.com/common/files/25771-DJIPhantom3AdvancedQuickStartGuide.pdf) | 10 | 0 to 40 | Yes | Wind is DJI's do-not-fly limit, not a rated spec |
| DJI | [Phantom 3 Professional](https://www.dji.com/support/product/phantom-3-pro) | 10 | 0 to 40 | No | Wind is the manual's do-not-fly limit, from an automatic summary: [link](https://elaborate.uca.es/wp-content/uploads/2021/06/Manual-DJI-Phantom-3-Professional.pdf) |
| DJI | [Phantom 3 4K](https://www.fullcompass.com/common/files/26320-Phantom34KUserManual.pdf) | 10 | 0 to 40 | No | Came from an automatic summary of the manual. Wind is its do-not-fly limit, not a rated spec |
| DJI | [Phantom 4 RTK](https://www.dji.com/support/product/phantom-4-rtk) | 10 | 0 to 40 | No | Wind is the manual's do-not-fly limit, from an automatic summary: [link](https://xcopter.com/download/Phantom_4_RTK_User_Manual_v2.6_EN.pdf) |
| DJI | [Inspire 1](https://www.dji.com/support/product/inspire-1) | 10 | -10 to 40 | Yes |  |
| DJI | [Inspire 2](https://www.dji.com/support/product/inspire-2) | 10 | -20 to 40 | Yes |  |
| DJI | [Inspire 3](https://www.dji.com/inspire-3/specs) | 12 | -20 to 40 | Yes | Takeoff and landing limit; 14 m/s in flight |
| DJI | [Matrice 300 RTK](https://www.dji.com/support/product/matrice-300) | 12 | -20 to 50 | Yes |  |
| DJI | [Matrice 350 RTK](https://enterprise.dji.com/matrice-350-rtk/specs) | 12 | -20 to 50 | Yes |  |
| DJI | [Matrice 400](https://enterprise.dji.com/matrice-400/specs) | 12 | -20 to 50 | Yes | Wind limit is for takeoff and landing |
| DJI | [Matrice 5T](https://www.dji.com/support/product/matrice-5t) | 12 | -20 to 50 | Yes | Wind limit is for takeoff and landing |
| DJI | [Matrice 600 Pro](https://www.dji.com/support/product/matrice600-pro) | 8 | -10 to 40 | Yes |  |
| Skydio | [X2](https://www.unmannedsystemstechnology.com/wp-content/uploads/2023/12/X2E-Color-Thermal-Datasheet-11-28-23.pdf) | 10.3 | -10 to 43 | Yes | From Skydio's datasheet for the X2E Color/Thermal |
| Skydio | [X10D](https://www.skydio.com/x10d/technical-specs) | 12.8 | -20 to 45 | Yes | Published as wind gust handling |
| Parrot | [ANAFI Thermal](https://www.parrot.com/en/drones/anafi-thermal/technical-specifications) | 13.9 | -10 to 40 | Yes |  |
| Parrot | [ANAFI UKR](https://www.parrot.com/en/anafi-ukr-technical-specifications) | 15 | -36 to 50 | Yes |  |
| Parrot | [Bebop 2](https://echanges.dila.gouv.fr/OPENDATA/AMF/ECO/2015/11/FCECO038633_20151120.pdf) | 17.4 | 0 to 40 | No | Converted from 39 mph head wind in Parrot's press release. Temperatures still to be found from the maker |
| Freefly | [Astro Max](https://docs.freeflysystems.com/astro/pilots-operating-handbook/limitations) | 8 | -20 to 50 | Yes | Freefly gives no rated limit. It says winds above 8-10 m/s can be dangerous; the lower number is entered |
| Teal | [Teal 2](https://militarysystems-tech.com/sites/militarysystems/files/supplier_docs/Teal2-30-OnePager.pdf) | 8 | -35.6 to 43.3 | Yes | Limit is for steady wind; gusts to 25 mph. Published as -32 to 110 °F |
| Sony | [Airpeak S1](https://helpguide.sony.net/airpeak/arss1/v1/en/print.pdf) | 20 | -10 to 40 | No | Came from an automatic summary of Sony's help guide; a shop page gives the same limits |

## Choices made

- Wind levels are converted to m/s: level 4 is 7.9, level 5 is 10.7, and level 6 or higher is 12. These are the top of levels 4 and 5, and HOVERAir and DJI publish the same pairs. Nothing converted from a level goes above 12.
- Where DJI gives a range for the wind limit, the top of the range is used.
- Where a maker gives separate wind limits for takeoff and for flight, the lower one is used.
- Limits given in km/h or mph are converted. The app rounds what it shows.
- Skydio publishes a gust limit instead of a wind limit. Its normal speed is the top speed with obstacle avoidance on.
- The Avata flight time is from the questions on its support page.

## Common makes

These come first in the app: DJI, Autel, Potensic, HOVERAir, Holy Stone, Ruko, Parrot, Skydio, FIMI and Hubsan. No sales figures were found, so this is a judgement call.

## Left out

People can still enter these under "Another brand".

| Drone | Why |
| --- | --- |
| Ryze Tello | Its manual says not to fly in wind and gives no number |
| Holy Stone HS720R and HS720E, Autel EVO (2018) and X-Star Premium, Potensic Dreamer Pro, Cogito Specta, Yuneec Typhoon H Plus and Mantis Q | No wind limit found |
