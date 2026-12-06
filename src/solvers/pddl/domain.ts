/**
 * PDDL model of Ricochet Robots for off-the-shelf classical planners.
 *
 * A slide is split into unit steps so plain STRIPS-style actions can express
 * it: `start-move` (cost 1) puts one robot in motion, `step` (cost 0) moves it
 * one cell while the next cell is open, and a `stop-*` action (cost 0) is only
 * applicable once a wall or a robot blocks the way. `finish` (cost 0) checks
 * the target with nothing in motion. With action costs, an optimal planner
 * minimises the number of start-move actions = the number of robot moves.
 *
 * Requirements: :typing :negative-preconditions :action-costs. No
 * disjunctions, quantifiers or conditional effects, so the domain works with
 * any planner that supports action costs (Fast Downward, Scorpion, ...).
 */
export const DOMAIN = `(define (domain ricochet-robots)
  (:requirements :typing :negative-preconditions :action-costs)
  (:types robot cell dir)
  (:predicates
    (at ?r - robot ?c - cell)
    (occupied ?c - cell)
    (next ?from - cell ?to - cell ?d - dir)   ; open neighbour, no wall in between
    (blocked ?c - cell ?d - dir)              ; wall or board edge on that side
    (idle)                                    ; no robot in motion
    (moving ?r - robot ?d - dir)
    (goal-robot ?r - robot)                   ; robots allowed to finish
    (goal-cell ?c - cell)
    (done))
  (:functions (total-cost) - number)

  (:action start-move
    :parameters (?r - robot ?d - dir)
    :precondition (and (idle) (not (done)))
    :effect (and (not (idle)) (moving ?r ?d) (increase (total-cost) 1)))

  (:action step
    :parameters (?r - robot ?from - cell ?to - cell ?d - dir)
    :precondition (and (moving ?r ?d) (at ?r ?from) (next ?from ?to ?d) (not (occupied ?to)))
    :effect (and (not (at ?r ?from)) (not (occupied ?from)) (at ?r ?to) (occupied ?to)))

  (:action stop-at-wall
    :parameters (?r - robot ?c - cell ?d - dir)
    :precondition (and (moving ?r ?d) (at ?r ?c) (blocked ?c ?d))
    :effect (and (not (moving ?r ?d)) (idle)))

  (:action stop-at-robot
    :parameters (?r - robot ?c - cell ?n - cell ?d - dir)
    :precondition (and (moving ?r ?d) (at ?r ?c) (next ?c ?n ?d) (occupied ?n))
    :effect (and (not (moving ?r ?d)) (idle)))

  (:action finish
    :parameters (?r - robot ?c - cell)
    :precondition (and (idle) (goal-robot ?r) (goal-cell ?c) (at ?r ?c))
    :effect (done))
)
`;
