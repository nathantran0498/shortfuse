// Keep both UV charts intact on a side swap. Only the dyed fabric changes
// hue. Reuse the existing Team uniform, including in the WebGL 1 fallback.
export function teamFabric(material) {
  const speare=material.name==='Speare Atelier';
  const suture=material.name.startsWith('Suture ');
  const uniform=material.name.startsWith('Scout ')||material.name.startsWith('Bastion ')||material.name.startsWith('Myth ');
  const dune=material.name.startsWith('Dune ');
  const paint=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.name='Team';
  material.customProgramCacheKey=()=>key+'-fabric-'+speare+'-'+dune+'-'+suture+'-'+uniform;
  material.onBeforeCompile=function(shader,renderer) {
    paint.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      diffuseColor.rgb = vec3(1.);
      #include <map_fragment>
      vec3 dye = diffuseColor.rgb;
      ${speare?`
      float wine=smoothstep(.16,.49,(dye.b-dye.g)/max(.01,dye.b))*smoothstep(.006,.05,dye.r-dye.b);
      if(diffuse.b > diffuse.r)
        diffuseColor.rgb=mix(dye,vec3(.08,.53,1.75)*dye.r,wine);
      else diffuseColor.rgb=mix(dye,dye*vec3(1.65,1.,1.),wine);
      `:uniform?`
      // Use relative saturation so dark folds turn with the rest of the coat.
      // Gunmetal, brass, beard and sunglasses keep their original colours.
      float blue = smoothstep(.18,.38,(dye.b-dye.g)/max(.008,dye.b))
                 * smoothstep(.04,.19,(dye.g-dye.r)/max(.008,dye.g));
      if (diffuse.r > diffuse.b)
        diffuseColor.rgb = mix(dye, vec3(1.04*dye.b,.19*dye.g,.32*dye.g+.045*dye.b), blue);
      `:suture?`
      // Keep the pale hair and violet piping out of the team dye mask.
      float jacket = smoothstep(.012,.055,dye.b - dye.g)
                   * smoothstep(.003,.038,dye.g - dye.r);
      if (diffuse.r > diffuse.b)
        diffuseColor.rgb = mix(dye, vec3(1.04*dye.b,.19*dye.g,.32*dye.g+.045*dye.b), jacket);
      `:dune?`
      float violet = smoothstep(.003, .031, dye.b - dye.r)
                   * smoothstep(.001, .014, dye.r - dye.g);
      vec3 tint = diffuse.r > diffuse.b ? vec3(1.58,.14,.21) : vec3(.38,.26,1.48);
      diffuseColor.rgb = mix(dye, tint*dye.b, violet);
      `:`
      float blue = smoothstep(.012, .055, dye.b - max(dye.r, dye.g));
      if (diffuse.r > diffuse.b)
        diffuseColor.rgb = mix(dye, dye.bgr * vec3(1.38, .62, .92), blue);
      `}
    `);
  };
}
