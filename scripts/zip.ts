import { createInterface } from "node:readline";
import yauzl from "yauzl";

type Zip = { names: string[]; lines(name: string): Promise<AsyncIterable<string>>; close(): void };

/** random access into a gtfs zip without unpacking it. go transit's stop_times is 180mb unzipped so yeah */
export function openZip(path: string): Promise<Zip> {
  return new Promise((ok, fail) => {
    yauzl.open(path, { lazyEntries: true, autoClose: false }, (err, zip) => {
      if (err || !zip) return fail(err);
      const entries = new Map<string, yauzl.Entry>();
      zip.on("entry", (e: yauzl.Entry) => {
        entries.set(e.fileName, e);
        zip.readEntry();
      });
      zip.on("error", fail);
      zip.on("end", () =>
        ok({
          names: [...entries.keys()],
          close: () => zip.close(),
          lines: (name) =>
            new Promise((yes, no) => {
              const e = entries.get(name);
              if (!e) return yes((async function* () {})());
              zip.openReadStream(e, (er, stream) => {
                if (er || !stream) return no(er);
                yes(createInterface({ input: stream, crlfDelay: Number.POSITIVE_INFINITY }));
              });
            }),
        }),
      );
      zip.readEntry();
    });
  });
}
