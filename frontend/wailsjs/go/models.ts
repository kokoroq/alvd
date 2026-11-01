export namespace config {
	
	export class Variables {
	    schemaVersion: number;
	    currentPhase: string;
	    selectSwitch: string;
	    newExternalSwitchName: string;
	    networkAdapterName: string;
	    existExternalSwitchName: string;
	    vhdxPath: string;
	    vmConfigPath: string;
	    isoPath: string;
	    nodeName: string;
	    vCPUCount: string;
	    vmMemory: string;
	    bootDiskSize: string;
	    s2DDiskCount: string;
	    s2DDiskSize: string;
	    computerName: string;
	    ipv4Address: string;
	    prefixLength: string;
	    defaultGateway: string;
	    dnsAddress: string;
	    ntpServers: string;
	
	    static createFrom(source: any = {}) {
	        return new Variables(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.schemaVersion = source["schemaVersion"];
	        this.currentPhase = source["currentPhase"];
	        this.selectSwitch = source["selectSwitch"];
	        this.newExternalSwitchName = source["newExternalSwitchName"];
	        this.networkAdapterName = source["networkAdapterName"];
	        this.existExternalSwitchName = source["existExternalSwitchName"];
	        this.vhdxPath = source["vhdxPath"];
	        this.vmConfigPath = source["vmConfigPath"];
	        this.isoPath = source["isoPath"];
	        this.nodeName = source["nodeName"];
	        this.vCPUCount = source["vCPUCount"];
	        this.vmMemory = source["vmMemory"];
	        this.bootDiskSize = source["bootDiskSize"];
	        this.s2DDiskCount = source["s2DDiskCount"];
	        this.s2DDiskSize = source["s2DDiskSize"];
	        this.computerName = source["computerName"];
	        this.ipv4Address = source["ipv4Address"];
	        this.prefixLength = source["prefixLength"];
	        this.defaultGateway = source["defaultGateway"];
	        this.dnsAddress = source["dnsAddress"];
	        this.ntpServers = source["ntpServers"];
	    }
	}

}

export namespace host {
	
	export class Target {
	    host: string;
	    port: string;
	    username: string;
	    password: string;
	    useSSL: boolean;
	    isLocal: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Target(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.host = source["host"];
	        this.port = source["port"];
	        this.username = source["username"];
	        this.password = source["password"];
	        this.useSSL = source["useSSL"];
	        this.isLocal = source["isLocal"];
	    }
	}
	export class VMCredential {
	    vmUsername: string;
	    vmPassword: string;
	
	    static createFrom(source: any = {}) {
	        return new VMCredential(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.vmUsername = source["vmUsername"];
	        this.vmPassword = source["vmPassword"];
	    }
	}

}

export namespace main {
	
	export class JSONFileResult {
	    success: boolean;
	    code: string;
	    params: Record<string, string>;
	    noticeCode: string;
	    noticeParams: Record<string, string>;
	    log: string;
	    detail: string;
	    jpath: string;
	    jdata: config.Variables;
	
	    static createFrom(source: any = {}) {
	        return new JSONFileResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.success = source["success"];
	        this.code = source["code"];
	        this.params = source["params"];
	        this.noticeCode = source["noticeCode"];
	        this.noticeParams = source["noticeParams"];
	        this.log = source["log"];
	        this.detail = source["detail"];
	        this.jpath = source["jpath"];
	        this.jdata = this.convertValues(source["jdata"], config.Variables);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ToFrontend {
	    success: boolean;
	    code: string;
	    params: Record<string, string>;
	    noticeCode: string;
	    noticeParams: Record<string, string>;
	    log: string;
	    detail: string;
	
	    static createFrom(source: any = {}) {
	        return new ToFrontend(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.success = source["success"];
	        this.code = source["code"];
	        this.params = source["params"];
	        this.noticeCode = source["noticeCode"];
	        this.noticeParams = source["noticeParams"];
	        this.log = source["log"];
	        this.detail = source["detail"];
	    }
	}

}

