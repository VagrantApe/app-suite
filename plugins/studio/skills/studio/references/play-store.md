# Google Play store kit for a Unity game

Everything Play Console asks for, ready before the owner reaches the screen that asks for it. Whenever you tell the owner to create or fill in something in Play Console, give the file for it in the same message: its full path, and the spec it meets. The owner should never have to read a spec off Play Console and send it back to you.

Keep every file in `~/Downloads/<Game>/store/play/`, named for where it goes. Draw the graphics with a Pillow script in `ArtSource/Store/` so they can be made again, in the game's own style.

| Play Console asks for | Spec | File |
|---|---|---|
| App icon | 512×512 PNG, square corners (Play rounds them). **The same art goes into the build** as the launcher icon (Player Settings → Android adaptive icon: 432 px background and foreground layers, plus the default icon) and the Unity splash is turned off, before the first bundle is built; unzip the `.aab` and look at `base/res/mipmap-*` to check. A store icon alone leaves the phone showing Unity's cube (one game shipped that way) | `icon-512.png` |
| Feature graphic | 1024×500 PNG or JPEG. Keep text off the edges and the center, which Play may crop or cover | `feature-1024x500.png` |
| Phone screenshots | 2 to 8. PNG or JPEG, each side 320 to 3840 px, **long side at most twice the short side**. A modern phone's 1080×2340 is too tall: make 1080×1920 (9:16), the capture scaled to the height with bars in its edge colour. Number them in upload order | `phone/01-….png` |
| Tablet screenshots | Optional. Same rules, from a tablet or a tablet emulator, during the device walk | `tablet/…` |
| **One-time product image**, one per product | **32-bit PNG (RGBA), 1:1, each side 512 to 1080 px, up to 8 MB. No text, promotions or branding**: no game name, no logo, no app icon, no price or "unlock" label. A picture of what the product is, in the game's style. Make it 1024×1024 and check mode and size in the script | `product-<productId>.png` |
| Subscription image | The same rules, one per plan | `product-<productId>.png` |

## Telling the owner to create one-time products

Give one table with everything Play Console's form asks, in the same message:

| Product ID (exact) | Name | Description | Price | Image |
|---|---|---|---|---|

And the purchase option the form asks for next, for every product:

| Purchase option ID | Purchase type | Backwards compatible | Countries | Price |
|---|---|---|---|---|
| `buy` (unique only within its product; can't be changed later) | **Buy**, not Rent | Yes (RevenueCat buys through it) | All | The USD price; let Play convert it for every country, never hand-edit countries |

Then the steps: Monetize with Play → Products → One-time products → Create; fill both tables in; **Activate** it, or it can't be bought. The product IDs match the RevenueCat products and the game's store data exactly. When the owner creates a product by hand, add it to RevenueCat yourself (type non_consumable for a one-time unlock, its entitlement, its offering package) the moment they say it exists and before they test a purchase: a product bought before RevenueCat knows it is auto-created as consumable with no entitlement, so the unlock doesn't survive a relaunch. A brand-new product can also fail its first purchase on Play's side for a few minutes while it propagates.

## Telling the owner to upload a bundle

Give the `.aab`'s full path and its versionCode. **Always give its release notes in the same message**, ready to paste: `<en-US>…</en-US>`, under 500 characters, what changed for a player since the last uploaded build. Unity bundles minify with R8 (keep rules only for Java that C# reaches by name; check them with the r8-analyzer skill), so the mapping ships inside the bundle and the deobfuscation warning goes away. Each upload needs a versionCode above the last one. A Unity bundle carries its native symbol tables inside it when `UserBuildSettings.DebugSymbols.format` is `IncludeInBundle` (level `SymbolTable`); with that set, the "debug symbols" warning goes away. "No testers" means the internal track needs an email list on its Testers tab and the opt-in link opened on the phone.

A copy installed with `adb` and signed with the debug key can't be updated from Play: the owner has to uninstall it first, which wipes the save. Offer to pull the save off the phone before they do.

## Telling the owner to go live

Ask once whether the owner's Play account is an **organization** or a **personal** one, and note the answer in the game's `docs/store/listing.md`. Organization accounts are exempt from Play's 12-tester, 14-day closed test, so for them it is never mentioned or put on a checklist: the owner moves the internal build straight to the live track. A personal account must run that closed test first; it goes on the board as an `@owner` item.

For an owner who knows the Console, give only what they paste (launch release notes, under 500 characters) and the store link that follows (`https://play.google.com/store/apps/details?id=<bundle id>`), not a walkthrough of the buttons.

## Telling the owner to fill in Data safety and the other App content forms

Give every screen's answers in one message, before they start: never just "Yes, it collects data". Answering Yes leads to account-creation methods, then a data-type checklist, then four questions per ticked type, so the message holds:
1. Screen 1: collects or shares (Yes/No), encrypted in transit, the account-creation method to tick, deletion requests.
2. Screen 2: a table of the exact data types to tick (Play's category > item names) with what each is in the game, and the line "everything else stays unticked" naming the categories.
3. Screen 3: per ticked type, collected / shared / both, processed ephemerally, required or optional, and the purposes.
Check the bundle before answering: AD_ID permission in the manifest, Unity crash reporting and analytics in UnityConnectSettings. Write the same answers into the game's docs/store/listing.md.
Data safety asks for a **Delete data URL** when deletion is offered: before the owner reaches it, the site's privacy page needs a section with its own anchor (`/privacy#delete-your-data`) that names the app and developer, lists the steps to request deletion, and says what is deleted, what is kept and for how long. Give the full URL with the Data safety answers.
Sign in details (was App access): any one-time product makes the answer Yes, with instructions that say there is no login and where the paid items are bought and restored.

## The four answers for every data type

**Every data type always comes with its four answers, in the same message that names it.** The questions, answered in Play's own option wording:
1. Is this data collected, shared, or both? (Collected / Shared; service providers processing for you are not sharing)
2. Is it processed ephemerally? ("No, this collected data is not processed ephemerally" unless it is only held in memory for the request)
3. Required or optional? ("Data collection is required (users can't turn off this data collection)" unless the app has a switch for it)
4. Why is this user data collected? (tick list from: App functionality, Analytics, Developer communications, Advertising or marketing, Fraud prevention security and compliance, Personalization, Account management; say which stay unticked)
Layout: **one block per data type, top to bottom, never columns.** Each block is headed `Category → Item`, then every question on Play's form in order, each with the answer in Play's own wording and every option listed (☑/☐ for checkboxes, ◉ for the chosen radio), ending with "Save":
### 1. Financial info → Purchase history
**Is this data collected, shared, or both?** ☑ Collected ☐ Shared
**Is this data processed ephemerally?** ◉ No, this collected data is not processed ephemerally
**Is this data required for your app, or can users choose whether it's collected?** ◉ Data collection is required (users can't turn off this data collection)
**Why is this user data collected?** ☑ App functionality ☐ Analytics ☐ Developer communications ☐ Advertising or marketing ☐ Fraud prevention, security, and compliance ☐ Personalization ☐ Account management
**Save**
(each checkbox and radio on its own line in the message to the owner)
Never name a data type without its block, and never make the owner ask for it.
