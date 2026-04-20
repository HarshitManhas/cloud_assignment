// AWS Configuration
const AWS_CONFIG = {
  region: 'eu-north-1',
  identityPoolId: 'eu-north-1:e0d380bc-e233-4642-80da-74e5009f6203',
  bucket: 'cloudnexus-harshitmanhas',
  tableName: 'CloudUsers'
};

// Initialize AWS SDK
AWS.config.region = AWS_CONFIG.region;
AWS.config.credentials = new AWS.CognitoIdentityCredentials({
  IdentityPoolId: AWS_CONFIG.identityPoolId
});

const dynamodb = new AWS.DynamoDB.DocumentClient();
const s3 = new AWS.S3();

// ── Toast ──
function toast(msg, type = 'info') {
  let box = document.querySelector('.toast-box');
  if (!box) { box = document.createElement('div'); box.className = 'toast-box'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ── Console Log ──
function log(id, svc, msg, type = 'inf') {
  const el = document.getElementById(id);
  if (!el) return;
  const time = new Date().toLocaleTimeString();
  el.innerHTML += `<div class="line"><span class="ts">[${time}]</span> <span class="svc">[${svc}]</span> <span class="${type}">${msg}</span></div>`;
  el.scrollTop = el.scrollHeight;
}

// ── Auth (DynamoDB-based) ──
const Auth = {
  current: JSON.parse(localStorage.getItem('current_user') || 'null'),

  async signup(name, email, password) {
    // Check if user exists
    const existing = await dynamodb.get({
      TableName: AWS_CONFIG.tableName,
      Key: { email: email }
    }).promise();

    if (existing.Item) throw new Error('User already exists');

    // Save to DynamoDB
    await dynamodb.put({
      TableName: AWS_CONFIG.tableName,
      Item: {
        email: email,
        name: name,
        password: password,
        status: 'CONFIRMED',
        created: new Date().toISOString().split('T')[0]
      }
    }).promise();
  },

  async login(email, password) {
    const result = await dynamodb.get({
      TableName: AWS_CONFIG.tableName,
      Key: { email: email }
    }).promise();

    if (!result.Item) throw new Error('User not found');
    if (result.Item.password !== password) throw new Error('Invalid password');

    this.current = result.Item;
    localStorage.setItem('current_user', JSON.stringify(this.current));
    return this.current;
  },

  logout() {
    this.current = null;
    localStorage.removeItem('current_user');
  },

  isLoggedIn() { return !!this.current; },

  async getUsers() {
    const result = await dynamodb.scan({
      TableName: AWS_CONFIG.tableName
    }).promise();
    return result.Items || [];
  },

  async deleteUser(email) {
    await dynamodb.delete({
      TableName: AWS_CONFIG.tableName,
      Key: { email: email }
    }).promise();
  }
};

// ── Storage (Real S3) ──
const Storage = {
  async listFiles() {
    const result = await s3.listObjectsV2({
      Bucket: AWS_CONFIG.bucket
    }).promise();
    return result.Contents || [];
  },

  async uploadFile(file) {
    await s3.putObject({
      Bucket: AWS_CONFIG.bucket,
      Key: file.name,
      Body: file,
      ContentType: file.type
    }).promise();
  },

  async deleteFile(key) {
    await s3.deleteObject({
      Bucket: AWS_CONFIG.bucket,
      Key: key
    }).promise();
  },

  getFileUrl(key) {
    return s3.getSignedUrl('getObject', {
      Bucket: AWS_CONFIG.bucket,
      Key: key,
      Expires: 3600
    });
  }
};

// ── Helpers ──
function formatBytes(b) {
  if (!b || b === 0) return '0 B';
  const k = 1024, s = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(b) / Math.log(k));
  return (b / Math.pow(k, i)).toFixed(1) + ' ' + s[i];
}
