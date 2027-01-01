// Relative family weights within each tier. Rotations split a family's weight.
// Columns: [tier (0 small, 1 medium, 2 large), easy, normal, hard].
// start/end: [small %, large %]. Medium = remainder to 100%.
// time: moves to cover 1-exp(-1) of the distance from start to end.
export const BALANCE={
  curves:{
    easy:    {start:[78,1.2],end:[72,2.9],time:220},
    normal:  {start:[64,2],end:[58,4],time:220},
    hard:    {start:[49,8],end:[39,15],time:220}
  },
  families:{
    '1':           [0,15,8,7],
    '11':          [0,23,17,18],
    '111':         [0,36,30,20],
    '10/11':       [0,12,16,15],
    '11/11':       [1,13,12,14],
    '1111':        [1,28,20,18],
    '010/111':     [1,7,7,10],
    '011/110':     [1,3,4,6],
    '110/011':     [1,3,4,6],
    '100/111':     [1,7,12,10],
    '001/111':     [1,7,12,10],
    '11111':       [2,36,36,22],
    '111/111':     [2,19,19,20],
    '111/111/111': [2,5,5,6],
    '100/100/111': [2,12,12,14],
    '11/11/10':    [2,8,8,10],
    '11/11/01':    [2,8,8,10]
  }
};
