# Formula and data checks run first. A failing check fails the build,
# so Railway will not deploy a wrong formula.
FROM node:22-alpine AS check
WORKDIR /src
COPY package.json check-all.mjs ./
COPY bonds ./bonds
COPY shape ./shape
COPY acids ./acids
COPY reactions ./reactions
COPY molecules ./molecules
RUN node check-all.mjs && echo passed > /check-ok

FROM caddy:2-alpine
# Copy the stamp so this image cannot be built unless the checks passed.
COPY --from=check /check-ok /srv/.check-ok
COPY Caddyfile /etc/caddy/Caddyfile
COPY *.html *.js *.css /srv/
COPY og.png /srv/og.png
COPY NOTES.md README.md .nojekyll /srv/
COPY molecules /srv/molecules
COPY vendor /srv/vendor
COPY bonds /srv/bonds
COPY shape /srv/shape
COPY acids /srv/acids
COPY reactions /srv/reactions
EXPOSE 8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
