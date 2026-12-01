# Formula and data checks run first. A failing check fails the build,
# so Railway will not deploy a wrong formula.
FROM node:22-alpine AS check
WORKDIR /src
COPY package.json ./
COPY tests ./tests
COPY demos ./demos
COPY assets ./assets
COPY applied ./applied
RUN node tests/check-all.mjs && echo passed > /check-ok

FROM caddy:2-alpine
# Copy the stamp so this image cannot be built unless the checks passed.
COPY --from=check /check-ok /srv/.check-ok
COPY Caddyfile /etc/caddy/Caddyfile
COPY index.html og.png NOTES.md README.md .nojekyll /srv/
COPY assets /srv/assets
COPY demos /srv/demos
COPY applied /srv/applied
COPY og /srv/og
# Redirect stubs: every old lesson URL forwards to its new home under demos/.
COPY ethanol.html periodic-table-atoms.html /srv/
COPY acids /srv/acids
COPY bonds /srv/bonds
COPY molecules /srv/molecules
COPY reactions /srv/reactions
COPY shape /srv/shape
EXPOSE 8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
