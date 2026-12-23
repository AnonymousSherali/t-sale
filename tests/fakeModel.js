import 'mingo/init/system';
import { Aggregator, Query } from 'mingo';
import { updateObject } from 'mingo/updater';
import mongoose from 'mongoose';

const copy = (doc) => (doc ? structuredClone(doc) : null);

/**
 * An in-memory stand-in for a Mongoose model. Filters, updates and pipelines are
 * evaluated by mingo, a JavaScript implementation of MongoDB's query language, so
 * the conditions the routes rely on are really applied. Ids are plain strings.
 */
export function fakeModel(name) {
  let rows = [];
  const matching = (filter) => rows.filter((row) => new Query(filter).test(row));

  function query(run) {
    const steps = { sort: null, skip: 0, limit: Infinity };
    const q = {
      select: () => q,
      lean: () => q,
      collation: () => q,
      sort: (s) => ((steps.sort = s), q),
      skip: (n) => ((steps.skip = n), q),
      limit: (n) => ((steps.limit = n), q),
      then: (resolve, reject) =>
        Promise.resolve()
          .then(() => run(steps))
          .then(resolve, reject),
    };
    return q;
  }
  const one = (filter) =>
    query(({ sort }) =>
      copy(sort ? new Query(filter).find(rows).sort(sort).all()[0] : matching(filter)[0])
    );

  return class FakeModel {
    static reset(docs = []) {
      rows = docs.map(copy);
    }
    static all() {
      return rows;
    }
    static find(filter = {}) {
      return query(({ sort, skip, limit }) => {
        const cursor = new Query(filter).find(rows);
        if (sort) cursor.sort(sort);
        return cursor.all().slice(skip, skip + limit).map(copy);
      });
    }
    static findOne = one;
    static findById = (_id) => one({ _id });
    static async countDocuments(filter) {
      return matching(filter).length;
    }
    static async aggregate(pipeline) {
      return new Aggregator(pipeline).run(rows);
    }
    static async updateOne(filter, change) {
      const [row] = matching(filter);
      if (!row) return { modifiedCount: 0 };
      updateObject(row, change);
      return { modifiedCount: 1 };
    }
    static async findOneAndUpdate(filter, change) {
      const [row] = matching(filter);
      if (!row) return null;
      updateObject(row, change);
      return copy(row);
    }
    static async findByIdAndDelete(_id) {
      const row = rows.find((r) => r._id === _id);
      rows = rows.filter((r) => r !== row);
      return copy(row);
    }
    static async distinct(field, filter) {
      return [...new Set(matching(filter).map((row) => row[field]))];
    }
    static async insertMany(docs) {
      rows.push(...docs.map(copy));
      return docs;
    }
    static async create(doc) {
      rows.push(copy(doc));
      return doc;
    }

    constructor(values) {
      Object.assign(this, { _id: `new-${rows.length + 1}`, status: 'Kutilmoqda' }, values);
    }
    async validate() {
      const Real = mongoose.models[name];
      if (!Real) return;
      // The real schema's rules; ids are strings here, so they get valid ones.
      const items = this.items?.map((i) => ({ ...i, product: new mongoose.Types.ObjectId() }));
      await new Real({ ...this, _id: undefined, items }).validate();
    }
    async save() {
      rows.push(copy({ ...this }));
    }
  };
}

/** Calls an API route and returns `{ status, body, headers }`. */
export async function call(handler, { method = 'GET', query = {}, body, headers = {} } = {}) {
  const result = { status: 200, body: undefined, headers: {} };
  const res = {
    headersSent: false,
    setHeader: (key, value) => (result.headers[key] = value),
    status: (code) => ((result.status = code), res),
    json: (value) => ((result.body = value), (res.headersSent = true), res),
    end: () => res,
  };
  await handler({ method, query, body, headers }, res);
  return result;
}
