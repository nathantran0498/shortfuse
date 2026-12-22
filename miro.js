// Preserve the original dyes and the continuous hem across Miro's two UV charts.
export function finishHem(material) {
  if(!['Miro front','Miro back'].includes(material.name)) return;
  const paint=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-hem';
  material.onBeforeCompile=function(shader,renderer) {
    paint.call(this,shader,renderer);
    // Carry a continuous hem across the two UV charts. Bind-space height
    // keeps the piping attached while either leg folds under the coat.
    const panel='varying vec2 vPanel;\n';
    shader.vertexShader=panel+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 leg=1.-step(vec4(.1),min(abs(skinIndex-7.),abs(skinIndex-34.)));
      vPanel=vec2(position.y,dot(leg,skinWeight));`);
    shader.fragmentShader=panel+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      {
        float y = vPanel.x;
        float cover = smoothstep(.035,.30,vPanel.y) * smoothstep(.682,.708,y) * (1.-smoothstep(.808,.873,y));
        float edgeDist = y-.714;
        vec3 weave = vec3(.030,.024,.052) * (1.+.10*sin(y*189.)+.05*sin(y*318.));
        weave *= .72 + .28*smoothstep(.0,.009,abs(edgeDist));
        vec3 hem = mix(weave,vec3(.44,.232,.07),1.-smoothstep(.001,.0025,abs(edgeDist)));
        diffuseColor.rgb = mix(diffuseColor.rgb,hem,cover);
      }
    `);
  };
}
