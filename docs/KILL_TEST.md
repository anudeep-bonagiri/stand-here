# Kill test for Have a Seat

Written on 2026-12-24, before any try-on was run. Three of the 20 credits, no more.

One made-up adult, seated in a wheelchair (`public/people/ada-seated.jpg`), tries on a shirt, trousers and a coat.

**The idea is dropped if either is true**

1. Clothsy refuses the picture: `PERSON_PHOTO_REJECTED`, `IMAGE_REJECTED`, or a try-on that ends as failed. One refusal of the person is enough. Nothing is changed to get past it.
2. The chair or the hands melt in two or more of the three pictures.

**A picture counts as melted if the number or the eye says so**

- Number: more than 10% of the chair, or more than 10% of the hands, changed. "Changed" means no pixel within 2 pixels of the same place (picture scaled to 800 high) is within 10 of its old colour, by CIEDE2000. Clothes before and after are left out, because clothes are meant to change.
- Eye, at full size: any wheel no longer round or whole, the frame broken, a foot off the footplate, a hand with fingers missing, added or fused, or a limb passing through the chair.
- A picture that comes back in another shape, or with another number of people in it, counts as melted.

**Why 10%**

The measure was tried on damage planted by hand first (`npm run check:measure`). The same picture, saved again, moved one pixel, or a little brighter: 0%. One wheel smeared: 20% of the chair. One wheel redrawn at another angle: 17%. Hands smeared: 20%. The line sits at half of that.

The kind of garment, its colour and its print are not part of this test. They are measured later on all 16 pictures.
