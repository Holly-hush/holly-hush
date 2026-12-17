# Holly Hush: look and feel

Written 2026-12-17. The screens follow `docs/ui-plan.md`; this file is only about how they look. All of it lives in `frontend/src/styles.css`, so changing the look is a one-file change.

## What we borrowed, and from where

Ideas only, from looking at public Secret Santa and gift sites (Giftruly's Secret Santa page, and the Elfster, DrawNames and Secret Santa Organizer style of flow). No logos, mascots, images, fonts or wording were copied.

| Idea | Seen in | How we use it |
|---|---|---|
| Soft tinted page, cards with a visible rim | Giftruly | The page background and `.card` |
| One bold headline with a highlighter mark on the key phrase | Giftruly | "Secret Santa, sorted." on the landing page and "Draw names. Keep the secret." on the signed-in home |
| Night-sky landing with a moon, snow and one big button | secretsantahub.com | The landing page and the snow |
| Ask one friendly thing first, with quick chips (Family, Work, Friends, Other) | Giftruly | The "What kind of group?" chips fill in a name |
| Big pill buttons, one strong colour for the main action | Giftruly | `button`, berry red; secondary buttons are see-through with a rim |
| Invite by link to WhatsApp or email, no paper slips | Giftruly, Elfster | "Share on WhatsApp", "Open in my mail app", copy link |
| The draw is private even from the organiser | All of them | Said plainly on the home screen; the host sees counts only |
| Name, budget and date first; wishlists next | Elfster, DrawNames | Create form fields; the wishlist editor on the group page |
| A tick showing who has added a wishlist | Giftster | "Wishlist added" beside each member (never the wishlist itself) |

## Rules for the look

- **Mobile first.** One column, up to 30rem wide. Test every screen at phone width first.
- **Plain CSS, system fonts, no images.** Rounded system fonts (`ui-rounded`, then the usual fallbacks) give the friendly feel with no font download.
- **A winter night.** Deep navy sky, glassy cards, a moon, a sleigh crossing the landing page, pine silhouettes and falling snow behind every screen. All of it is CSS and inline SVG (`components/Snow.tsx`, `components/Scenery.tsx`). Snow is 42 fixed flakes, so there is no randomness and no timers. Motion is switched off for people whose device asks for reduced motion. The festive reveal animation is still its own later task.
- **A landing page first.** A signed-out visitor sees what the app is, how it works in four steps, why it feels fair, and one button, "Start a Secret Santa", which leads to sign in. Invite links skip it and go straight to sign in and the one-tap join.
- **Colours.** Berry `#d52a60` for the main action, mint `#8be3b6` for links and good news, near-white ink on navy cards, indigo for chips, gold for the highlighter mark and notes. White on berry is about 5.1:1 and ink on card about 13:1.
- **Words.** Short and plain. Say what will happen before it happens ("The link is shown only once here"). Errors come from `apiMessage`, never from the server.
- **Reuse the classes.** `card`, `chips` and `chip`, `actions`, `message` and `message error`, `note`, `badge`, `members`, `link-box`. Add new classes to `styles.css` rather than writing inline styles.
- **Accessibility basics.** Every input has a label (`sr-only` where the design hides it), errors use `role="alert"`, focus rings are visible, and nothing relies on colour alone.
