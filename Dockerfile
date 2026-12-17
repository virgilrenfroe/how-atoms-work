# Known-answer tests run first (node:test, tests/*.test.mjs). A failing test fails
# the build, so Railway will not deploy a wrong formula.
FROM node:22-alpine AS check
WORKDIR /src
COPY package.json index.html README.md ./
COPY tests ./tests
COPY demos ./demos
COPY assets ./assets
COPY applied ./applied
COPY og ./og
RUN node tests/check-all.mjs && echo passed > /check-ok

# Static site, served like the other labs.
FROM nginx:alpine
# Copy the stamp so this image cannot be built unless the tests passed.
COPY --from=check /check-ok /usr/share/nginx/html/.check-ok
COPY index.html og.png .nojekyll /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
COPY demos /usr/share/nginx/html/demos
COPY applied /usr/share/nginx/html/applied
COPY og /usr/share/nginx/html/og
# One-hop redirect pages at every old lesson address (meta refresh; these also work on GitHub Pages).
COPY ethanol.html periodic-table-atoms.html /usr/share/nginx/html/
COPY acids /usr/share/nginx/html/acids
COPY bonds /usr/share/nginx/html/bonds
COPY molecules /usr/share/nginx/html/molecules
COPY reactions /usr/share/nginx/html/reactions
COPY shape /usr/share/nginx/html/shape
EXPOSE 80
