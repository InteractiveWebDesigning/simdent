<p align="center">
  <img src="logo.svg" alt="Simdent logo" width="120">
</p>

<h1 align="center">Simdent</h1>
<p align="center"><em>Simulations for Students</em></p>

---

## Overview

Simdent is a web platform of interactive physics simulations for students in Classes 11 and 12. Each simulation focuses on a single concept from the curriculum and lets learners adjust parameters with sliders and observe the results in real time. A reset control is provided on every simulation page.

## Scope

| Subject   | Classes  | Status           |
|-----------|----------|------------------|
| Physics   | Class 11 | In development   |
| Physics   | Class 12 | Planned          |
| Chemistry | -        | Planned          |

The content is currently in English only.

## Project Structure

```
index.html            Homepage with class chooser
about.html            About page
contact.html          Contact page with email pop-up
terms.html            Terms and Conditions
style.css             Shared styles
homescript.js         Shared script (menu, class chooser, pop-up)
logo.svg              Project logo
class11/
  ch3-motion-in-a-plane/   Chapter folder (simulation pages to be added)
class12/                   Class 12 chapters (to be added)
```

Each simulation page is planned to have its own HTML, CSS, and JavaScript files, so that changes to one simulation do not affect another.

## Live Site

The site is published with GitHub Pages at:

https://interactivewebdesigning.github.io/simdent/

## Running Locally

No build step is required. Open `index.html` in a web browser, or serve the folder with any static file server.

## Contributing

This is a proprietary project. Issues and suggestions are welcome, but contributions are accepted only with prior written permission from the copyright holder.

## License

Copyright (c) 2026 Interactive Web Designing Pvt. Ltd. All rights reserved.

This repository is published for viewing and for access to the hosted site. Copying, modifying, distributing, or creating derivative works from the contents is not permitted without prior written permission. See [LICENSE](LICENSE) for the full terms.
