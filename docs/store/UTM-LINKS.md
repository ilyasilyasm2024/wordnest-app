# Play Store links with UTM tracking

Package: `com.ilyasqb.wordnest`

Each platform gets its own link, so Play Console can show where installs come from:
**Store performance → Traffic sources → Third-party referrals** (data shows up after 1–2 days).

The website buttons already use `utm_source=website&utm_content=<lang>` (see `scripts/build-site.js`).

## Per platform

| Platform | Where to put it | Link |
|---|---|---|
| TikTok | bio | https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest&referrer=utm_source%3Dtiktok%26utm_medium%3Dbio |
| Instagram | bio | https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest&referrer=utm_source%3Dinstagram%26utm_medium%3Dbio |
| YouTube | Shorts / channel description | https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest&referrer=utm_source%3Dyoutube%26utm_medium%3Ddescription |
| Pinterest | pin link | https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest&referrer=utm_source%3Dpinterest%26utm_medium%3Dpin |
| X | bio / posts | https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest&referrer=utm_source%3Dx%26utm_medium%3Dsocial |
| Reddit | posts / comments | https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest&referrer=utm_source%3Dreddit%26utm_medium%3Dpost |

## Track a single video

Add `%26utm_content%3Dep01` to the end of the link (replace `ep01` with the episode number). Example:

https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest&referrer=utm_source%3Dtiktok%26utm_medium%3Dpost%26utm_content%3Dep01

Note: TikTok and Instagram don't make links in video captions clickable, only the bio link. To tell episodes apart there, you need a link page (like Linktree).
