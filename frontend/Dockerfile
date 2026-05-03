# FROM mirror.gcr.io/library/node:20.19.6-slim
FROM node:20.19.6-slim

WORKDIR /app

# COPY .npmrc package.json ./
COPY package.json ./

# RUN --mount=type=secret,id=npmtoken \
#     NPM_TOKEN=$(cat /run/secrets/npmtoken) && \
#     echo "//europe-west1-npm.pkg.dev/vf-grp-aib-dev-hk06-sbx-alpha/npm-proxy/:_authToken=${NPM_TOKEN}" >> /app/.npmrc && \
#     npm install --loglevel=error && \
#     sed -i '/_authToken/d' /app/.npmrc

RUN npm install --loglevel=error

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host"]