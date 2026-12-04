function isReadOnlyRequest(method, rawURL) {
 const url = new URL(rawURL);
 if (method === 'POST' && url.pathname === '/api/cloud/v1/user/login') return true;
 if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) return false;
 const unsafe = ['re_build', 'rebuild', 'is_refresh_cleaning_ratio', 'refresh_cleaning_ratio'];
 return !unsafe.some(key => url.searchParams.has(key) && !['', '0', 'false'].includes(url.searchParams.get(key).toLowerCase()));
}
module.exports = { isReadOnlyRequest };
