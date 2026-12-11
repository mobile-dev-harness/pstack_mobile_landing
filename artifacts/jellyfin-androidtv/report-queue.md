# QueueLifecycle

TLC reached more states than the chart budget of 500, so the chart draws only the bug paths: 13 states and 12 arrows.

## NoCrash breaks
The shortest path has 2 steps:
0. orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="Init" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
1. SwitchOrder: orderMode="RANDOM" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="SwitchOrder" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
2. RandomPeek1: orderMode="RANDOM" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="RANDOM_NONPOSITIVE_SIZE" lastOp="RandomPeek1_Crash" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=TRUE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>

## EntryIndexConsistent breaks
The shortest path has 2 steps:
0. orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="Init" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
1. AddSupplier: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="AddSupplier" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
2. RemoveEntry: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="RemoveCurrent_NoNext" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=1 crashed=FALSE entryIndex=-1 removedEntries=1 staleEndFiredWrong=FALSE fetched=<<>>

## NoDeadlock breaks
The shortest path has 2 steps:
0. orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="Init" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
1. SwitchOrder: orderMode="RANDOM" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="SwitchOrder" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
2. RandomPeek1: orderMode="RANDOM" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="RANDOM_NONPOSITIVE_SIZE" lastOp="RandomPeek1_Crash" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=TRUE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>

## NextIndicesInBounds breaks
The shortest path has 3 steps:
0. orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="Init" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
1. AddSupplier: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="AddSupplier" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
2. SwitchOrder: orderMode="SHUFFLE" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="SwitchOrder" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
3. ShufflePeek1: orderMode="SHUFFLE" nextIndices=<<1>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="ShufflePeek1_Add" staleEndEvent=0 nextId=2 shuffleDupOrOob=TRUE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>

## NoShuffleOutOfBounds breaks
The shortest path has 3 steps:
0. orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="Init" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
1. AddSupplier: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="AddSupplier" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
2. SwitchOrder: orderMode="SHUFFLE" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="SwitchOrder" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
3. ShufflePeek1: orderMode="SHUFFLE" nextIndices=<<1>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="ShufflePeek1_Add" staleEndEvent=0 nextId=2 shuffleDupOrOob=TRUE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>

## EstimatedSizeAccurate breaks
The shortest path has 4 steps:
0. orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="Init" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
1. AddSupplier: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="AddSupplier" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
2. RemoveEntry: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=1 crashReason="NONE" lastOp="RemoveCurrent_NoNext" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=1 crashed=FALSE entryIndex=-1 removedEntries=1 staleEndFiredWrong=FALSE fetched=<<>>
3. ClearQueue: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="ClearQueue" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=1 staleEndFiredWrong=FALSE fetched=<<>>
4. AddSupplier: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=2 repeatMode="NONE" supplierSize=2 crashReason="NONE" lastOp="AddSupplier" staleEndEvent=0 nextId=3 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=1 staleEndFiredWrong=FALSE fetched=<<2>>

## NoStaleStreamEnd breaks
The shortest path has 4 steps:
0. orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=0 repeatMode="NONE" supplierSize=0 crashReason="NONE" lastOp="Init" staleEndEvent=0 nextId=1 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=-1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<>>
1. AddSupplier: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=2 crashReason="NONE" lastOp="AddSupplier" staleEndEvent=0 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
2. EmitStreamEnded: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<>> entry=1 repeatMode="NONE" supplierSize=2 crashReason="NONE" lastOp="EmitStreamEnded" staleEndEvent=1 nextId=2 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=0 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1>>
3. NextDefault: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<0>> entry=2 repeatMode="NONE" supplierSize=2 crashReason="NONE" lastOp="NextDefault" staleEndEvent=1 nextId=3 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=1 removedEntries=0 staleEndFiredWrong=FALSE fetched=<<1, 2>>
4. HandleStreamEnded: orderMode="DEFAULT" nextIndices=<<>> playedIndices=<<0>> entry=2 repeatMode="NONE" supplierSize=2 crashReason="NONE" lastOp="HandleStreamEnded" staleEndEvent=0 nextId=3 shuffleDupOrOob=FALSE removedInCurrent=0 crashed=FALSE entryIndex=1 removedEntries=0 staleEndFiredWrong=TRUE fetched=<<1, 2>>
