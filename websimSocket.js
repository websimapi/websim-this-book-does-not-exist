class WebsimSocket {
  constructor() {
    this.party = {
      client: {
        id: null,
        username: null
      },
      peers: {},
      subscribe: (callback) => {
        this.peerSubscribers.push(callback);
        return () => {
          this.peerSubscribers = this.peerSubscribers.filter(cb => cb !== callback);
        };
      }
    };
    
    this.peerSubscribers = [];
    this.collections = {};
    this.socket = new WebSocket(`wss://${window.location.host}/ws`);
    
    this.socket.onopen = () => {
      console.log('WebSocket connection established');
    };
    
    this.socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'connected') {
        this.party.client.id = data.clientId;
        this.party.client.username = data.username;
        this.party.peers[data.clientId] = { id: data.clientId, username: data.username };
        this.notifyPeerSubscribers();
      } else if (data.type === 'peers') {
        this.party.peers = data.peers;
        this.notifyPeerSubscribers();
      } else if (data.type === 'collection_update') {
        this.handleCollectionUpdate(data.collection, data.records);
      }
      
      if (this.onmessage) {
        this.onmessage({ data });
      }
    };
  }
  
  notifyPeerSubscribers() {
    for (const subscriber of this.peerSubscribers) {
      subscriber(this.party.peers);
    }
  }
  
  send(data) {
    if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ ...data, clientId: this.party.client.id, username: this.party.client.username }));
    }
  }
  
  handleCollectionUpdate(collectionName, records) {
    if (!this.collections[collectionName]) {
      this.collections[collectionName] = {
        records: [],
        subscribers: [],
        filters: {}
      };
    }
    
    this.collections[collectionName].records = records;
    
    for (const subscriber of this.collections[collectionName].subscribers) {
      subscriber(records);
    }
    
    for (const filterKey in this.collections[collectionName].filters) {
      const { filter, subscribers } = this.collections[collectionName].filters[filterKey];
      const filteredRecords = this.filterRecords(records, filter);
      for (const subscriber of subscribers) {
        subscriber(filteredRecords);
      }
    }
  }
  
  filterRecords(records, filter) {
    if (!filter) return records;
    
    return records.filter(record => {
      for (const key in filter) {
        if (filter[key] === null) {
          if (record[key] !== null && record[key] !== undefined) {
            return false;
          }
        } else if (record[key] !== filter[key]) {
          return false;
        }
      }
      return true;
    });
  }
  
  collection(name) {
    if (!this.collections[name]) {
      this.collections[name] = {
        records: [],
        subscribers: [],
        filters: {}
      };
    }
    
    const self = this;
    
    return {
      async create(data) {
        const record = {
          ...data,
          id: crypto.randomUUID(),
          username: self.party.client.username,
          created_at: new Date().toISOString()
        };
        
        self.send({ type: 'collection_create', collection: name, record });
        return record;
      },
      
      async update(id, data) {
        self.send({ type: 'collection_update', collection: name, id, data });
        return { id, ...data };
      },
      
      async delete(id) {
        self.send({ type: 'collection_delete', collection: name, id });
        return { success: true };
      },
      
      getList() {
        return self.collections[name]?.records || [];
      },
      
      subscribe(callback) {
        if (!self.collections[name]) {
          self.collections[name] = {
            records: [],
            subscribers: [],
            filters: {}
          };
        }
        
        self.collections[name].subscribers.push(callback);
        callback(self.collections[name].records);
        
        return () => {
          self.collections[name].subscribers = self.collections[name].subscribers.filter(cb => cb !== callback);
        };
      },
      
      filter(filterObj) {
        const filterKey = JSON.stringify(filterObj);
        
        if (!self.collections[name].filters[filterKey]) {
          self.collections[name].filters[filterKey] = {
            filter: filterObj,
            subscribers: []
          };
        }
        
        return {
          getList() {
            return self.filterRecords(self.collections[name]?.records || [], filterObj);
          },
          
          subscribe(callback) {
            self.collections[name].filters[filterKey].subscribers.push(callback);
            callback(this.getList());
            
            return () => {
              self.collections[name].filters[filterKey].subscribers = 
                self.collections[name].filters[filterKey].subscribers.filter(cb => cb !== callback);
            };
          }
        };
      }
    };
  }
}

window.WebsimSocket = WebsimSocket;

