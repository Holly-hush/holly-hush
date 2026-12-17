# Holly Hush: look and feel

Written 2026-12-17. The screens follow `docs/ui-plan.md`; this file is only about how they look. All of it lives in `frontend/src/styles.css`, so changing the look is a one-file change.

## What we borrowed, and from where

Ideas only, from looking at public Secret Santa and gift sites (Giftruly's Secret Santa page, and the Elfster, DrawNames and Secret Santa Organizer style of flow). No logos, mascots, images, fonts or wording were copied.

| Idea | Seen in | How we use it |
|---|---|---|
| Soft blush-to-lavender page, white cards with a visible rim | Giftruly | The page background and `.card` |
| One bold headline with a highlighter mark on the key phrase | Giftruly | "Draw names. Keep the secret." on the home screen |
| Ask one friendly thing first, with quick chips (Family, Work, Friends, Other) | Giftruly | The "What kind of group?" chips fill in a name |
| Big pill buttons, one strong colour for the main action | Giftruly | `button`, berry red; secondary buttons are white with a rim |
| Invite by link to WhatsApp or email, no paper slips | Giftruly, Elfster | "Share on WhatsApp", "Open in my mail app", copy link and code |
| The draw is private even from the organiser | All of them | Said plainly on the home screen; the host sees counts only |
| Name, budget and date first; wishlists next | Elfster, DrawNames | Create form fields; the wishlist editor on the group page |
| A tick showing who has added a wishlist | Giftster | "Wishlist added" beside each member (never the wishlist itself) |

## Rules for the look

- **Mobile first.** One column, up to 30rem wide. Test every screen at phone width first.
- **Plain CSS, system fonts, no images, no animation.** Rounded system fonts (`ui-rounded`, then the usual fallbacks) give the friendly feel with no font download. Animation stays out until the core is proven; the festive reveal is its own add-on.
- **Colours.** Berry `#c21e56` for the main action, holly green for good news and links, plum ink `#261a3a`, lilac for chips and highlights, gold only for the highlighter mark and notes. White text on berry is about 5.6:1 and ink on white about 14:1.
- **Words.** Short and plain. Say what will happen before it happens ("This code is shown only once"). Errors come from `apiMessage`, never from the server.
- **Reuse the classes.** `card`, `chips` and `chip`, `actions`, `message` and `message error`, `note`, `badge`, `members`, `code`. Add new classes to `styles.css` rather than writing inline styles.
- **Accessibility basics.** Every input has a label (`sr-only` where the design hides it), errors use `role="alert"`, focus rings are visible, and nothing relies on colour alone.
