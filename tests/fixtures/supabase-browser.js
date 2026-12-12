(() => {
  const now = new Date().toISOString();
  const me = {
    id: "user-one",
    email: "test@example.invalid",
    user_metadata: {},
  };
  const db = {
    couple_members: [
      { couple_id: "pair", user_id: "user-one", display_name: "Prueba" },
      { couple_id: "pair", user_id: "user-two", display_name: "Pareja" },
    ],
    user_profiles: [
      { user_id: "user-one", display_name: "Prueba" },
      { user_id: "user-two", display_name: "Pareja" },
    ],
    couple_settings: [],
    plans: [],
    memories: [
      {
        id: "memory-one",
        couple_id: "pair",
        created_by: "user-one",
        title: "Viaje de prueba",
        memory_date: "2026-11-01",
        category: "viaje",
        photo_url: "pair/photo.png",
        created_at: now,
        favorite: true,
      },
    ],
    goals: [
      {
        id: "goal-one",
        couple_id: "pair",
        title: "Viaje",
        current_amount: 100,
        target_amount: 500,
        created_by: "user-one",
        created_at: now,
      },
    ],
    activity_ideas: [
      {
        id: "idea-one",
        couple_id: "pair",
        title: "Café en el parque",
        description: "Una tarde juntos",
        estimated_budget: 50000,
        place_id: "place-one",
        created_at: now,
      },
    ],
    places: [
      {
        id: "place-one",
        couple_id: "pair",
        name: "Parque",
        latitude: 4.4,
        longitude: -75.2,
        created_at: now,
      },
    ],
    goal_movements: [],
    notifications: [],
  };
  window.__db = db;
  class Query {
    constructor(table) {
      this.table = table;
      this.filters = [];
      this.orderColumns = [];
      this.value = null;
      this.action = "select";
      this.one = false;
      this.rangeStart = 0;
      this.rangeEnd = 999;
    }
    select() {
      return this;
    }
    eq(k, v) {
      this.filters.push((x) => x[k] === v);
      return this;
    }
    is(k,v){this.filters.push(x=>v===null?x[k]==null:x[k]===v);return this;}
    in(k, v) {
      this.filters.push((x) => v.includes(x[k]));
      return this;
    }
    order(column) {
      this.orderColumns.push(column);
      return this;
    }
    range(a, b) {
      this.rangeStart = a;
      this.rangeEnd = b;
      return this;
    }
    limit(n) {
      this.rangeEnd = n - 1;
      return this;
    }
    maybeSingle() {
      this.one = true;
      return this;
    }
    single() {
      this.one = true;
      return this;
    }
    insert(v) {
      this.action = "insert";
      this.value = v;
      return this;
    }
    upsert(v) {
      return this.insert(v);
    }
    update(v) {
      this.action = "update";
      this.value = v;
      return this;
    }
    delete() {
      this.action = "delete";
      return this;
    }
    then(resolve, reject) {
      try {
        if (this.table === "couple_chat_reactions" && this.orderColumns.includes("id")) {
          return Promise.resolve({
            data: null,
            error: { message: "column couple_chat_reactions.id does not exist" },
          }).then(resolve, reject);
        }
        let rows = db[this.table] || [];
        if (this.action === "insert") {
          const input = (
            Array.isArray(this.value) ? this.value : [this.value]
          ).map((x) => ({ id: crypto.randomUUID(), created_at: now, ...x }));
          rows.push(...input);
          db[this.table] = rows;
          return Promise.resolve({
            data: this.one ? input[0] : input,
            error: null,
          }).then(resolve, reject);
        }
        const selected = rows.filter((x) => this.filters.every((f) => f(x)));
        if (this.action === "update")
          selected.forEach((x) => Object.assign(x, this.value));
        if (this.action === "delete")
          db[this.table] = rows.filter((x) => !selected.includes(x));
        const resultRows = ["couple_diary_voices", "couple_wishlist", "couple_home_purchases", "couple_watchlist", "couple_watch_ratings"].includes(this.table)
          ? selected.map(row => ({ ...row }))
          : selected;
        return Promise.resolve({
          data: this.one
            ? resultRows[0] || null
            : resultRows.slice(this.rangeStart, this.rangeEnd + 1),
          error: null,
        }).then(resolve, reject);
      } catch (e) {
        return Promise.reject(e).then(resolve, reject);
      }
    }
  }
  const client = {
    from: (table) => new Query(table),
    rpc: (name, args) => {
      if (name === "mark_couple_chat_read") {
        for (const message of db.couple_chat_messages || []) {
          if (message.couple_id === args.p_couple_id && message.created_by !== me.id &&
              args.p_message_ids.includes(message.id)) message.read_at ||= now;
        }
        return { error: null };
      }
      if (name === "monthly_goal_progress") return {data:[{goal_id:"goal-one",change:50}],error:null};
      if (name === "list_couple_letters") return new Query("love_letters").eq("couple_id", args.p_couple_id);
      if (name === "create_couple_capsule") {
        const id=crypto.randomUUID();
        (db.couple_capsules ||= []).push({id,couple_id:args.p_couple_id,created_by:me.id,title:args.p_title,category:args.p_category,opens_on:args.p_opens_on,created_at:now});
        (db.couple_capsule_messages ||= []).push({capsule_id:id,message:args.p_message});
        return {data:id,error:null};
      }
      if (name === "create_future_project") {
        const p={id:"future-one",couple_id:args.p_couple_id,title:args.p_title,description:args.p_description,category:args.p_category,status:args.p_status,target_date:args.p_target_date,goal_id:args.p_goal_id,dream_id:args.p_dream_id,created_at:now};
        (db.couple_future_projects ||= []).push(p);
        (db.couple_future_steps ||= []).push(...args.p_steps.map((title,i)=>({id:"future-step-"+i,couple_id:p.couple_id,project_id:p.id,title,done:false,created_at:now})));
        return {data:p.id,error:null};
      }
      if (name === "save_adventure_memory") {
        const memory={id:"memory-adventure",couple_id:args.p_couple_id,title:args.p_title,description:args.p_description,memory_date:args.p_date,category:args.p_memory_category,place_id:args.p_place_id,location:db.places.find(p=>p.id===args.p_place_id)?.name,photo_url:args.p_photo_url};
        db.memories.push(memory);
        (db.couple_adventures ||= []).push({id:"adventure-memory",couple_id:args.p_couple_id,kind:"experience",title:args.p_title,status:args.p_done?"done":"pending",category:args.p_adventure_category,memory_id:memory.id});
        return {data:{adventure_id:"adventure-memory",memory_id:memory.id},error:null};
      }
      if (name === "record_goal_movement") {
        const goal = db.goals.find((x) => x.id === args.p_goal_id);
        goal.current_amount += args.p_amount;
        return { data: { id: "movement" }, error: null };
      }
      return { data: null, error: null };
    },
    auth: {
      onAuthStateChange: (fn) => {
        setTimeout(() => fn("SIGNED_IN", { user: me }), 0);
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    channel: () => ({
      on() {
        return this;
      },
      subscribe() {
        return this;
      },
    }),
    removeChannel: async () => {},
    storage: {
      from: () => ({
        createSignedUrl: async () => ({ data: { signedUrl: "/icon-192.png" } }),
        upload: async () => ({ data: {} }),
        remove: async () => ({}),
      }),
    },
    functions: { invoke: async () => ({ data: { sent: 0 }, error: null }) },
  };
  window.supabase = { createClient: () => client };
})();
