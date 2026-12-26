# create-pluggie-app

Start a Pluggie app from a starter kit.

```sh
npx https://github.com/pluggie-app/create-pluggie-app/releases/download/v0.1.0/create-pluggie-app-0.1.0.tgz my-app --template next
```

The package is not on npm yet, so it runs from the tarball of a release.

The SDK is not on npm yet either. If `npm install` in the new app cannot find `@pluggie/sdk`, install it from its release:

```sh
npm install https://github.com/pluggie-app/pluggie-sdk-js/releases/download/v0.1.0/pluggie-sdk-0.1.0.tgz
```

For the Flutter kit, use the git dependency from the [pluggie-sdk-dart](https://github.com/pluggie-app/pluggie-sdk-dart) README.

Without `--template` it lists the kits and asks for one.

| Option                 | Meaning                                                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `<dir>`                | Folder to create. It must be empty or missing. The folder name becomes the project name.                    |
| `-t, --template <kit>` | The kit to write: `html`, `next`, `vite-react`, `nuxt`, `sveltekit`, `angular`, `astro`, `expo`, `flutter`. |
| `--list`               | Print the kits the site serves.                                                                             |
| `--origin <url>`       | The Pluggie site to fetch from. Default `https://pluggie.app`.                                              |
| `--from <dir>`         | Read kits from a local folder (`kits/`) instead of a site.                                                  |

It writes the kit's files and prints the next steps: apply `pluggie.yaml`, mint a publishable key, fill `.env`, run.
It never writes a key. The kits are the ones `pluggie init <dir> --kit <name>` writes, served at `<origin>/kit/`.

## API reference

On the site origin: `/docs/api`, `/docs/api/<service id>`, `/api-reference/openapi/all.json`,
`/api-reference/postman/all.postman_collection.json` and `/api-reference/postman/pluggie.postman_environment.json`.

## Development

```sh
npm ci
npm run check
```

`npm run check` runs the types, lint, tests, build and a run of the packed tarball. We run it on our
own machines, so a pull request shows no checks here.

## License

MIT
