// The minitool is an isolated document. Fill only the missing methods
// actually used by the C3 mesh generator on older WebViews.
(function(){
  function add(object,key,fn){
    if(!object[key])Object.defineProperty(object,key,{value:fn,configurable:true,writable:true})
  }
  add(Object,'hasOwn',function(o,k){return Object.prototype.hasOwnProperty.call(o,k)})
  add(Array.prototype,'at',function(i){return this[i<0?i+this.length:i]})
  add(Array.prototype,'flat',function(depth){
    depth=depth===undefined?1:depth
    return depth<=0?this.slice():this.reduce(function(r,item){
      if(Array.isArray(item))for(const x of item.flat(depth-1))r.push(x)
      else r.push(item)
      return r
    },[])
  })
  add(Array.prototype,'flatMap',function(fn,scope){return this.map(fn,scope).flat()})
  add(String.prototype,'replaceAll',function(find,withWhat){return this.split(find).join(withWhat)})
  if(typeof globalThis==='undefined')window.globalThis=window
})()
